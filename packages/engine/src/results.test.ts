import {
  createBank,
  createDrawSlide,
  createEmptyProject,
  createQuestionSlide,
  createResultSlide,
  createScene,
  createSlide,
} from '@eloquent/model';
import type { ChoiceQuestion, Question, Slide } from '@eloquent/model';
import { describe, expect, it } from 'vitest';
import { createEngine } from './index';
import type { EngineEvent, SessionState } from './types';

/** Result slides in the engine (docs/briefs/P7.7-result-slides.md). */

/** A question slide that branches at once (no feedback layers waiting). */
const quizSlide = (kind: Question['kind'], stage: { width: number; height: number }) => {
  const slide = createQuestionSlide(kind, stage);
  slide.question!.feedback.by = 'none';
  slide.question!.required = false;
  return slide;
};

/**
 * Intro; q1 (multiple choice, 10 points); a draw of 1 from a bank holding one
 * true/false (10 points); a survey pick one; the result of every graded
 * question; End.
 */
function course(change: (result: Slide) => void = () => {}) {
  const project = createEmptyProject('Results');
  const q1 = quizSlide('multipleChoice', project.stage);
  const banked = quizSlide('trueFalse', project.stage);
  const bank = createBank('Bank', project.stage);
  bank.slides = [banked];
  project.banks = [bank];
  const draw = createDrawSlide(bank.id);
  draw.draw = { ...draw.draw!, count: 1 };
  const survey = quizSlide('pickOne', project.stage);
  const result = createResultSlide(project.stage);
  change(result);
  const end = createSlide('End');
  project.scenes = [
    { ...createScene(), slides: [createSlide('Intro'), q1, draw, survey, result, end] },
  ];
  const start = (restore?: SessionState) => {
    const engine = createEngine(project, restore ? { restore } : {});
    const events: EngineEvent[] = [];
    engine.on((event) => events.push(event));
    engine.tick(0);
    return { engine, events };
  };
  return {
    project,
    q1: q1.question as ChoiceQuestion,
    banked: banked.question as ChoiceQuestion,
    survey: survey.question as Extract<Question, { kind: 'pickOne' }>,
    slides: { q1, banked, draw, survey, result, end },
    start,
  };
}

/** Answer q1 right and the drawn true/false wrong, and pick in the survey; then the result. */
function answerThrough(c: ReturnType<typeof course>, engine: ReturnType<typeof createEngine>) {
  engine.jumpToSlide(c.slides.q1.id);
  engine.pointer('click', c.q1.choices[0]!.object);
  engine.pointer('click', c.q1.submit!);
  expect(engine.getView().slideId).toBe(c.slides.banked.id);
  engine.pointer('click', c.banked.choices[1]!.object);
  engine.pointer('click', c.banked.submit!);
  engine.pointer('click', c.survey.choices[0]!.object);
  engine.pointer('click', c.survey.submit!);
  expect(engine.getView().slideId).toBe(c.slides.result.id);
}

describe('a graded result', () => {
  it('adds up every graded question, a drawn one included and the survey not, and fails at 50%', () => {
    const c = course();
    const { engine } = c.start();
    answerThrough(c, engine);
    // 10 (q1 right) + 0 (the drawn one wrong) of 10 + 10: 50%, below the pass mark of 80.
    expect(engine.getView().variables).toMatchObject({
      ResultScore: 10,
      ResultMaxScore: 20,
      ResultPercent: 50,
      ResultPassPercent: 80,
      ResultPassed: false,
    });
    const shown = engine.getView().layers.map((layer) => layer.id);
    expect(shown).toContain(c.slides.result.result!.layers.failed);
    expect(shown).not.toContain(c.slides.result.result!.layers.passed);
    expect(engine.getState().res).toEqual({ [c.slides.result.id]: { s: 10, m: 20 } });
  });

  it('passes at the mark or above, and shows the Passed layer', () => {
    const c = course((result) => {
      result.result!.passPercent = 50;
    });
    const { engine } = c.start();
    answerThrough(c, engine);
    expect(engine.getView().variables['ResultPassed']).toBe(true);
    expect(engine.getView().layers.map((layer) => layer.id)).toContain(
      c.slides.result.result!.layers.passed,
    );
  });

  it('counts only the chosen slides: a draw stands for its questions, a result for its own', () => {
    const c = course();
    c.slides.result.result!.include = { kind: 'chosen', slides: [c.slides.draw.id] };
    const second = createResultSlide(c.project.stage, 'Overall');
    second.result!.include = { kind: 'chosen', slides: [c.slides.result.id, c.slides.q1.id] };
    c.project.scenes[0]!.slides.push(second);
    const { engine } = c.start();
    answerThrough(c, engine);
    // Only the drawn true/false, answered wrong: 0 of 10.
    expect(engine.getView().variables).toMatchObject({ ResultScore: 0, ResultMaxScore: 10 });
    engine.jumpToSlide(second.id);
    // The first result's question and q1, each once: 10 of 20.
    expect(engine.getView().variables).toMatchObject({ ResultScore: 10, ResultMaxScore: 20 });
  });

  it('counts an unanswered question as 0 of its points', () => {
    const c = course();
    const { engine } = c.start();
    engine.jumpToSlide(c.slides.result.id);
    expect(engine.getView().variables).toMatchObject({
      ResultScore: 0,
      ResultMaxScore: 20,
      ResultPercent: 0,
    });
  });
});

describe('a survey result', () => {
  it('counts the survey questions answered', () => {
    const c = course((result) => {
      result.result!.kind = 'survey';
    });
    const { engine } = c.start();
    engine.jumpToSlide(c.slides.result.id);
    expect(engine.getView().variables).toMatchObject({ ResultScore: 0, ResultMaxScore: 1 });
    answerThrough(c, engine);
    expect(engine.getView().variables).toMatchObject({ ResultScore: 1, ResultMaxScore: 1 });
  });
});

describe('tracking by a result slide', () => {
  it('completes the course on reaching it, with its success and score, and keeps them on resume', () => {
    const c = course();
    c.project.tracking.completion = { kind: 'result', slide: c.slides.result.id };
    const { engine, events } = c.start();
    expect(engine.getTracking()).toMatchObject({ complete: false, success: 'unknown' });
    answerThrough(c, engine);
    expect(engine.getTracking()).toEqual({
      complete: true,
      success: 'failed',
      progress: expect.any(Number),
      score: { raw: 10, max: 20 },
    });
    expect(events.filter((event) => event.type === 'trackingChange')).toHaveLength(1);
    // Elsewhere, the built-in variables describe the tracked result.
    engine.next();
    expect(engine.getView().slideId).toBe(c.slides.end.id);
    expect(engine.getView().variables['ResultPercent']).toBe(50);
    const resumed = c.start(engine.getState());
    expect(resumed.engine.getTracking()).toMatchObject({
      complete: true,
      success: 'failed',
      score: { raw: 10, max: 20 },
    });
  });
});
