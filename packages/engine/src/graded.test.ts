import { createEmptyProject, createQuestionSlide, createScene, createSlide } from '@eloquent/model';
import type { Question } from '@eloquent/model';
import { describe, expect, it } from 'vitest';
import { createEngine } from './index';
import { markAnswer, readNumber } from './quiz';
import type { EngineEvent, SessionState } from './types';

const stage = { width: 1280, height: 720 };
const question = <K extends Question['kind']>(kind: K) =>
  createQuestionSlide(kind, stage).question as Extract<Question, { kind: K }>;
const typed = (...values: string[]) => ({ chosen: [], values });

describe('marking the graded kinds', () => {
  it('marks true or false as one choice of two', () => {
    const q = question('trueFalse');
    expect(q.choices).toHaveLength(2);
    expect(markAnswer(q, { chosen: [q.choices[0]!.id], values: [] })).toMatchObject({
      correct: true,
    });
    expect(markAnswer(q, { chosen: [q.choices[1]!.id], values: [] })).toMatchObject({
      correct: false,
    });
  });

  it('marks fill in the blank, trimmed, ignoring case unless asked not to', () => {
    const q = { ...question('fillInBlank'), answers: ['Paris', 'Lutetia'] };
    expect(markAnswer(q, typed('  paris '))).toEqual({ answered: true, correct: true, score: 10 });
    expect(markAnswer(q, typed('Lutetia'))).toMatchObject({ correct: true });
    expect(markAnswer(q, typed('Rome'))).toEqual({ answered: true, correct: false, score: 0 });
    expect(markAnswer(q, typed('   '))).toMatchObject({ answered: false });
    expect(markAnswer({ ...q, caseSensitive: true }, typed('paris'))).toMatchObject({
      correct: false,
    });
  });

  it('marks numeric answers by any condition met, between including both ends', () => {
    const base = question('numeric');
    const answer = (conditions: (typeof base)['answers'], text: string) =>
      markAnswer({ ...base, answers: conditions }, typed(text)).correct;
    expect(answer([{ op: 'equal', value: 10 }], '10')).toBe(true);
    expect(answer([{ op: 'equal', value: 10 }], '10.5')).toBe(false);
    expect(answer([{ op: 'notEqual', value: 10 }], '9')).toBe(true);
    expect(answer([{ op: 'less', value: 10 }], '10')).toBe(false);
    expect(answer([{ op: 'lessOrEqual', value: 10 }], '10')).toBe(true);
    expect(answer([{ op: 'greater', value: 10 }], '11')).toBe(true);
    expect(answer([{ op: 'greaterOrEqual', value: 10 }], '9.99')).toBe(false);
    expect(answer([{ op: 'between', from: 1, to: 5 }], '1')).toBe(true);
    expect(answer([{ op: 'between', from: 5, to: 1 }], '5')).toBe(true);
    expect(answer([{ op: 'between', from: 1, to: 5 }], '5.01')).toBe(false);
    // Either condition will do.
    expect(
      answer(
        [
          { op: 'equal', value: 3 },
          { op: 'equal', value: 7 },
        ],
        '7',
      ),
    ).toBe(true);
    // A comma as the decimal mark; something that is not a number is wrong, not unanswered.
    expect(readNumber('3,5')).toBe(3.5);
    expect(readNumber('1,000.5')).toBe(null);
    expect(markAnswer(base, typed('ten'))).toEqual({ answered: true, correct: false, score: 0 });
  });

  it('marks matching and sequence dropdowns whole: all right, or wrong; any unchosen is unanswered', () => {
    const matching = question('matchingDropdown');
    const matches = matching.pairs.map((pair) => pair.match);
    expect(markAnswer(matching, typed(...matches))).toMatchObject({
      answered: true,
      correct: true,
    });
    expect(markAnswer(matching, typed(matches[0]!, matches[2]!, matches[1]!))).toMatchObject({
      answered: true,
      correct: false,
    });
    expect(markAnswer(matching, typed(matches[0]!, '', matches[2]!))).toMatchObject({
      answered: false,
    });
    const sequence = question('sequenceDropdown');
    const steps = sequence.steps.map((step) => step.text);
    expect(markAnswer(sequence, typed(...steps))).toMatchObject({ correct: true });
    expect(markAnswer(sequence, typed(...[...steps].reverse()))).toMatchObject({ correct: false });
  });
});

/** A question slide of `kind`, then an ordinary slide. */
function course(kind: Question['kind'], options: { random?: () => number } = {}) {
  const project = createEmptyProject('Graded');
  const quiz = createQuestionSlide(kind, project.stage);
  project.scenes = [{ ...createScene(), slides: [quiz, createSlide('After')] }];
  const start = (restore?: SessionState) => {
    const engine = createEngine(project, { ...options, ...(restore ? { restore } : {}) });
    const events: EngineEvent[] = [];
    engine.on((event) => events.push(event));
    engine.tick(0);
    const view = (id: string) =>
      engine.getView().layers[0]?.objects.find((object) => object.id === id);
    return { engine, events, view };
  };
  return { project, quiz, start };
}

describe('answering the graded kinds', () => {
  it('takes what is typed, marks it on Submit, then shows it and takes no more', () => {
    const { quiz, start } = course('fillInBlank');
    const q = quiz.question as Extract<Question, { kind: 'fillInBlank' }>;
    const { engine, events, view } = start();
    engine.pointer('click', q.submit!);
    expect(events.some((event) => event.type === 'questionUnanswered')).toBe(true);
    expect(engine.input(q.entry!, 'ANSWER')).toBe(true);
    expect(view(q.entry!)!.value).toBe('ANSWER');
    engine.pointer('click', q.submit!);
    expect(events.filter((event) => event.type === 'questionSubmit')).toEqual([
      expect.objectContaining({ result: 'correct', score: 10 }),
    ]);
    expect(engine.getView().slideIndex).toBe(1);
    engine.previous();
    expect(view(q.entry!)).toMatchObject({ value: 'ANSWER', locked: true });
    expect(engine.input(q.entry!, 'changed')).toBe(false);
    // Kept in the session, and so on resume.
    const resumed = start(engine.getState());
    expect(resumed.view(q.entry!)).toMatchObject({ value: 'ANSWER', locked: true });
  });

  it('keeps what was typed in an unfinished question when the session is resumed', () => {
    const { quiz, start } = course('numeric');
    const q = quiz.question as Extract<Question, { kind: 'numeric' }>;
    const { engine } = start();
    engine.input(q.entry!, '42');
    expect(engine.getState().q).toEqual({ [quiz.id]: { a: 0, v: ['42'] } });
    const resumed = start(engine.getState());
    expect(resumed.view(q.entry!)).toMatchObject({ value: '42' });
    expect(resumed.view(q.entry!)!.locked).toBeUndefined();
  });

  it('lists a matching question’s options shuffled, and always a sequence’s', () => {
    // With random always 0 the order of three is [1, 2, 0] (see quiz.test.ts).
    const matching = course('matchingDropdown', { random: () => 0 });
    const m = matching.quiz.question as Extract<Question, { kind: 'matchingDropdown' }>;
    const first = matching.start();
    expect(first.view(m.pairs[0]!.select)!.options).toEqual([
      m.pairs[1]!.match,
      m.pairs[2]!.match,
      m.pairs[0]!.match,
    ]);
    // Answered right through the dropdowns, whatever the order shown.
    m.pairs.forEach((pair) => first.engine.input(pair.select, pair.match));
    first.engine.pointer('click', m.submit!);
    expect(first.engine.getView().slideIndex).toBe(1);
    const sequence = course('sequenceDropdown', { random: () => 0 });
    const s = sequence.quiz.question as Extract<Question, { kind: 'sequenceDropdown' }>;
    expect(sequence.start().view(s.steps[0]!.select)!.options).toEqual([
      s.steps[1]!.text,
      s.steps[2]!.text,
      s.steps[0]!.text,
    ]);
  });
});

describe('marking the drag kinds (P7.2 step B, marking only so far)', () => {
  it('marks a word bank by the word dropped in the blank', () => {
    const q = question('wordBank');
    const [right, wrong] = q.words;
    expect(markAnswer(q, typed(right!.object))).toMatchObject({ answered: true, correct: true });
    expect(markAnswer(q, typed(wrong!.object))).toMatchObject({ answered: true, correct: false });
    expect(markAnswer(q, typed(''))).toMatchObject({ answered: false });
  });

  it('marks drag matching by each item’s target, and a sequence by the order left', () => {
    const matching = question('matchingDrag');
    const targets = matching.pairs.map((pair) => pair.target);
    expect(markAnswer(matching, typed(...targets))).toMatchObject({ correct: true });
    expect(markAnswer(matching, typed(targets[1]!, targets[0]!, targets[2]!))).toMatchObject({
      answered: true,
      correct: false,
    });
    expect(markAnswer(matching, typed('', '', ''))).toMatchObject({ answered: false });
    const sequence = question('sequenceDrag');
    const objects = sequence.steps.map((step) => step.object);
    expect(markAnswer(sequence, typed(...objects))).toMatchObject({ correct: true });
    expect(markAnswer(sequence, typed(...[...objects].reverse()))).toMatchObject({
      correct: false,
    });
  });
});
