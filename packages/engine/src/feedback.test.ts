import {
  addFeedbackLayers,
  createEmptyProject,
  createFeedbackMaster,
  createQuestionSlide,
  createScene,
  createSlide,
} from '@eloquent/model';
import type { ChoiceQuestion, Question, Slide } from '@eloquent/model';
import { describe, expect, it } from 'vitest';
import { createEngine } from './index';
import type { EngineEvent, SessionState } from './types';

/** Submit and the feedback layers (docs/briefs/P7.5-feedback.md). */

const stage = { width: 1280, height: 720 };

function course<K extends Question['kind']>(
  kind: K,
  change: (q: Extract<Question, { kind: K }>, slide: Slide) => void = () => {},
) {
  const project = createEmptyProject('Feedback');
  const quiz = createQuestionSlide(kind, project.stage);
  const question = quiz.question as Extract<Question, { kind: K }>;
  change(question, quiz);
  // Layers the change now calls for (try again, with more tries), from the master.
  addFeedbackLayers(quiz, createFeedbackMaster(stage));
  const end = createSlide('End');
  project.scenes = [{ ...createScene(), slides: [quiz, createSlide('After'), end] }];
  const start = (restore?: SessionState) => {
    const engine = createEngine(project, restore ? { restore } : {});
    const events: EngineEvent[] = [];
    engine.on((event) => events.push(event));
    engine.tick(0);
    const shown = () =>
      engine
        .getView()
        .layers.map((layer) => layer.id)
        .slice(1);
    const view = (id: string) =>
      engine
        .getView()
        .layers.flatMap((layer) => layer.objects)
        .find((object) => object.id === id);
    return { engine, events, shown, view };
  };
  return { project, quiz, question, end, start };
}

describe('Submit shows the result’s feedback layer', () => {
  it('shows Try Again and waits; its button closes it; Correct then waits for Continue', () => {
    const { question, start } = course('multipleChoice', (q) => {
      q.attempts = 2;
    });
    const { correct, tryAgain } = question.feedback;
    expect(tryAgain).not.toBeNull();
    const { engine, shown } = start();
    engine.pointer('click', question.choices[1]!.object);
    engine.pointer('click', question.submit!);
    expect(shown()).toEqual([tryAgain!.layer]);
    expect(engine.getView().slideIndex).toBe(0);
    // Try Again: the layer closes, and the learner answers again.
    engine.pointer('click', tryAgain!.button!);
    expect(shown()).toEqual([]);
    expect(engine.getView().slideIndex).toBe(0);
    engine.pointer('click', question.choices[0]!.object);
    engine.pointer('click', question.submit!);
    expect(shown()).toEqual([correct!.layer]);
    expect(engine.getView().slideIndex).toBe(0);
    // Continue: the correct branch, here the next slide.
    engine.pointer('click', correct!.button!);
    expect(engine.getView().slideIndex).toBe(1);
  });

  it('takes the incorrect branch from Incorrect’s Continue', () => {
    const { question, end, start } = course('trueFalse', (q) => {
      q.branch.incorrect = { kind: 'slide', slide: 'placeholder' };
    });
    question.branch.incorrect = { kind: 'slide', slide: end.id };
    const { engine, shown } = start();
    engine.pointer('click', question.choices[1]!.object);
    engine.pointer('click', question.submit!);
    expect(shown()).toEqual([question.feedback.incorrect!.layer]);
    engine.pointer('click', question.feedback.incorrect!.button!);
    expect(engine.getView().slideId).toBe(end.id);
  });

  it('branches at once with feedback none, or when the layer was deleted', () => {
    const none = course('multipleChoice', (q) => {
      q.feedback.by = 'none';
    });
    const first = none.start();
    first.engine.pointer('click', none.question.choices[0]!.object);
    first.engine.pointer('click', none.question.submit!);
    expect(first.engine.getView().slideIndex).toBe(1);

    // The Correct layer deleted after the slide was made.
    const gone = course('multipleChoice');
    gone.quiz.layers = gone.quiz.layers.filter(
      (layer) => layer.id !== gone.question.feedback.correct!.layer,
    );
    gone.question.feedback.correct = null;
    const second = gone.start();
    second.engine.pointer('click', gone.question.choices[0]!.object);
    second.engine.pointer('click', gone.question.submit!);
    expect(second.engine.getView().slideIndex).toBe(1);
  });

  it('shows a survey’s Thank You, whose Continue takes its branch', () => {
    const { question, end, start } = course('pickOne');
    question.branch.answered = { kind: 'slide', slide: end.id };
    const { engine, shown } = start();
    engine.pointer('click', question.choices[0]!.object);
    engine.pointer('click', question.submit!);
    expect(shown()).toEqual([question.feedback.answered!.layer]);
    engine.pointer('click', question.feedback.answered!.button!);
    expect(engine.getView().slideId).toBe(end.id);
  });

  it('keeps a feedback layer left open on resume, and Next still goes on', () => {
    const { question, start } = course('multipleChoice');
    const first = start();
    first.engine.pointer('click', question.choices[0]!.object);
    first.engine.pointer('click', question.submit!);
    const resumed = start(first.engine.getState());
    expect(resumed.engine.getView().slideIndex).toBe(0);
    expect(resumed.shown()).toEqual([question.feedback.correct!.layer]);
    // Finished, so Next is not held; it goes to the next slide as Next does.
    expect(resumed.engine.next()).toBe(true);
    expect(resumed.engine.getView().slideIndex).toBe(1);
  });

  it('does nothing with continueQuestion when no question is finished or waiting', () => {
    const { question, start } = course('multipleChoice');
    const { engine, events } = start();
    engine.pointer('click', question.feedback.correct!.button!);
    expect(engine.getView().slideIndex).toBe(0);
    expect(events.some((event) => event.type === 'warning')).toBe(false);
  });
});

describe('feedback by choice', () => {
  const byChoice = (kind: 'multipleChoice' | 'multipleResponse') =>
    course(kind, (q) => {
      const choices = (q as ChoiceQuestion).choices;
      (q as ChoiceQuestion).feedback.by = 'choice';
      choices[0]!.feedback = 'Yes: the first is right.';
      choices[1]!.feedback = 'The second is not.';
      if (kind === 'multipleResponse') choices[0]!.correct = true;
    });

  it('puts the picked choice’s words in the message', () => {
    const { question, start } = byChoice('multipleChoice');
    const q = question as ChoiceQuestion;
    const { engine, view } = start();
    engine.pointer('click', q.choices[1]!.object);
    engine.pointer('click', q.submit!);
    expect(view(q.feedback.incorrect!.message!)!.text).toBe('The second is not.');
  });

  it('puts each picked choice’s words on a line of its own for multiple response', () => {
    const { question, start } = byChoice('multipleResponse');
    const q = question as ChoiceQuestion;
    const { engine, view } = start();
    engine.pointer('click', q.choices[0]!.object);
    engine.pointer('click', q.choices[1]!.object);
    engine.pointer('click', q.choices[2]!.object);
    engine.pointer('click', q.submit!);
    // The third has no feedback of its own: it adds no line.
    expect(view(q.feedback.incorrect!.message!)!.text).toBe(
      'Yes: the first is right.\nThe second is not.',
    );
  });

  it('leaves the layer’s own words when nothing picked has feedback, or feedback is by question', () => {
    const { question, start } = byChoice('multipleChoice');
    const q = question as ChoiceQuestion;
    const { engine, view } = start();
    engine.pointer('click', q.choices[2]!.object);
    engine.pointer('click', q.submit!);
    expect(view(q.feedback.incorrect!.message!)!.text).toBeUndefined();
    const plain = course('multipleChoice');
    const second = plain.start();
    second.engine.pointer('click', plain.question.choices[1]!.object);
    second.engine.pointer('click', plain.question.submit!);
    expect(second.view(plain.question.feedback.incorrect!.message!)!.text).toBeUndefined();
  });
});
