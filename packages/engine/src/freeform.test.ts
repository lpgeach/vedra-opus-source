import { createEmptyProject, createQuestionSlide, createScene, createSlide } from '@eloquent/model';
import type { Question } from '@eloquent/model';
import { describe, expect, it } from 'vitest';
import { createEngine } from './index';
import type { EngineEvent, SessionState } from './types';

/** Freeform questions in the engine (docs/briefs/P7.4-freeform-questions.md). */

function course<K extends Question['kind']>(kind: K) {
  const project = createEmptyProject('Freeform');
  const quiz = createQuestionSlide(kind, project.stage);
  project.scenes = [{ ...createScene(), slides: [quiz, createSlide('After')] }];
  const question = quiz.question as Extract<Question, { kind: K }>;
  const start = (restore?: SessionState) => {
    const engine = createEngine(project, restore ? { restore } : {});
    const events: EngineEvent[] = [];
    engine.on((event) => events.push(event));
    engine.tick(0);
    const view = (id: string) =>
      engine.getView().layers[0]?.objects.find((object) => object.id === id);
    const submits = () => events.filter((event) => event.type === 'questionSubmit');
    return { engine, events, view, submits };
  };
  return { project, quiz, question, start };
}

describe('freeform pick one and pick many', () => {
  it('selects one picture at a time for pick one, and marks it right', () => {
    const { question, start } = course('freePickOne');
    const [right, wrong] = question.choices.map((choice) => choice.object);
    const { engine, view, submits } = start();
    engine.pointer('click', wrong!);
    engine.pointer('click', right!);
    expect(view(right!)!.state).toBe('selected');
    expect(view(wrong!)!.state).toBe('normal');
    engine.pointer('click', question.submit!);
    expect(submits()).toEqual([expect.objectContaining({ result: 'correct', score: 10 })]);
    expect(engine.getView().slideIndex).toBe(1);
  });

  it('marks pick many right only for exactly the right pictures, with attempts', () => {
    const { quiz, question, start } = course('freePickMany');
    question.attempts = 2;
    question.choices[1]!.correct = true;
    const [a, b, c] = question.choices.map((choice) => choice.object);
    const { engine, view, submits } = start();
    // Nothing picked: no answer.
    engine.pointer('click', question.submit!);
    expect(submits()).toEqual([]);
    // Too many: wrong, a try left.
    engine.pointer('click', a!);
    engine.pointer('click', b!);
    engine.pointer('click', c!);
    engine.pointer('click', question.submit!);
    expect(submits().at(-1)).toMatchObject({ result: 'tryAgain', score: 0 });
    // Clicking a picked one again unpicks it.
    engine.pointer('click', c!);
    expect(view(c!)!.state).toBe('normal');
    engine.pointer('click', question.submit!);
    expect(submits().at(-1)).toMatchObject({ result: 'correct', score: 10 });
    expect(engine.getState().q![quiz.id]).toEqual({ a: 2, r: 'c', s: 10, c: [0, 1] });
    // Back on it: kept and fixed.
    engine.previous();
    expect([a, b, c].map((id) => view(id!)!.state)).toEqual(['selected', 'selected', 'normal']);
    engine.pointer('click', c!);
    expect(view(c!)!.state).toBe('normal');
  });
});

describe('freeform text entry', () => {
  it('is marked as fill in the blank, and kept', () => {
    const { question, start } = course('freeText');
    const { engine, view, submits } = start();
    engine.input(question.entry!, ' ANSWER ');
    engine.pointer('click', question.submit!);
    expect(submits()).toEqual([expect.objectContaining({ result: 'correct' })]);
    engine.previous();
    expect(view(question.entry!)).toMatchObject({ value: ' ANSWER ', locked: true });
  });
});

describe('freeform shortcut key', () => {
  it('takes each press as the answer, with the modifiers held, and its attempts', () => {
    // The factory's key is Ctrl+S.
    const { quiz, question, start } = course('freeKey');
    question.attempts = 3;
    const { engine, events, submits } = start();
    // Not answers: a modifier alone, and Tab.
    expect(engine.key('Control', { ctrl: true })).toBe(false);
    expect(engine.key('Tab')).toBe(false);
    expect(submits()).toEqual([]);
    // S without Ctrl is wrong; Ctrl+Shift+S too (the modifiers must match).
    expect(engine.key('s')).toBe(true);
    expect(engine.key('S', { ctrl: true, shift: true })).toBe(true);
    expect(submits().map((event) => event.type === 'questionSubmit' && event.result)).toEqual([
      'tryAgain',
      'tryAgain',
    ]);
    // An answering press is nothing else: no key-press event, and no slide change.
    expect(events.filter((event) => event.type === 'keyPress').map((e) => e)).toEqual([
      { type: 'keyPress', key: 'Control' },
      { type: 'keyPress', key: 'Tab' },
    ]);
    // The last try: wrong, so the question's incorrect branch (the next slide) is taken.
    // (The arrow keys' own slide change is the player's; it skips an answering press.)
    expect(engine.key('ArrowRight')).toBe(true);
    expect(submits().at(-1)).toMatchObject({ result: 'incorrect' });
    expect(engine.getView().slideIndex).toBe(1);
    // Finished: presses are for triggers again.
    expect(engine.getState().q![quiz.id]).toEqual({ a: 3, r: 'i', s: 0, v: ['ArrowRight'] });
  });

  it('marks the right key right, without case, and moves on', () => {
    const { question, start } = course('freeKey');
    const { engine, submits } = start();
    expect(engine.key('S', { ctrl: true })).toBe(true);
    expect(submits()).toEqual([expect.objectContaining({ result: 'correct', score: 10 })]);
    expect(engine.getView().slideIndex).toBe(1);
    engine.previous();
    expect(engine.key('s', { ctrl: true })).toBe(false);
    expect(question.key.key).toBe('s');
  });

  it('keeps a wrong press on resume, and the attempts used', () => {
    const { quiz, question, start } = course('freeKey');
    question.attempts = 2;
    const first = start();
    first.engine.key('x');
    const resumed = start(first.engine.getState());
    expect(resumed.engine.getState().q![quiz.id]).toEqual({ a: 1, v: ['X'] });
    resumed.engine.key('s', { ctrl: true });
    expect(resumed.submits()).toEqual([expect.objectContaining({ result: 'correct', attempt: 2 })]);
  });
});
