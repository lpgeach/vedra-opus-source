import { createChoiceObject, createId, plainRichText } from '@eloquent/model';
import type { Question, RichText, SceneObject, Slide } from '@eloquent/model';
import { editor } from './project-store';
import type { OpenProject } from './project-store';

/**
 * What Form View does to a question slide (docs/briefs/P7.1-question-model.md).
 * Each change is one undo step: the question itself, and the objects it names.
 */

/** The words of rich text as plain text, a line for each paragraph. */
export function plainWords(doc: RichText | null | undefined): string {
  if (!doc) return '';
  const words = (node: RichText['content'][number]): string =>
    node.type === 'text' ? (node.text ?? '') : (node.content ?? []).map(words).join('');
  return doc.content.map(words).join('\n');
}

const step = (label: string, run: () => void) => {
  editor.beginGesture(label);
  try {
    run();
  } finally {
    editor.commitGesture();
  }
};

const objectOn = (slide: Slide, id: string | null): SceneObject | undefined =>
  id === null ? undefined : slide.baseLayer.objects.find((object) => object.id === id);

/** Change the question's settings. */
export function setQuestion(open: OpenProject, slide: Slide, question: Question, label: string) {
  step(label, () => open.history.execute('slide.setQuestion', { slideId: slide.id, question }));
}

/** Set an object's words (a prompt or a choice), unless they are already those. */
export function setWords(open: OpenProject, slide: Slide, objectId: string | null, text: string) {
  const object = objectOn(slide, objectId);
  if (!object || (object.type !== 'text' && object.type !== 'choice')) return;
  if (plainWords(object.props.text) === text) return;
  step('Change question text', () =>
    open.history.execute('object.update', {
      objectId: object.id,
      changes: { props: { text: plainRichText(text) } },
    }),
  );
}

/** Add a choice: an object under the last one, and its entry in the question. */
export function addChoice(open: OpenProject, slide: Slide, question: Question) {
  const objects = question.choices
    .map((choice) => objectOn(slide, choice.object))
    .filter((object): object is SceneObject => !!object);
  const last = objects.at(-1);
  const mark = question.kind === 'multipleChoice' ? 'radio' : 'checkbox';
  const object = createChoiceObject(
    'New answer',
    mark,
    last
      ? {
          x: last.frame.x,
          y: last.frame.y + 60,
          width: last.frame.width,
          height: last.frame.height,
        }
      : { x: 100, y: 200 },
    `Choice ${question.choices.length + 1}`,
  );
  object.timing = { start: 0, duration: 'untilEnd' };
  object.buttonSet =
    question.kind === 'multipleChoice' ? (last?.buttonSet ?? createId('obj')) : null;
  step('Add choice', () => {
    open.history.execute('object.add', { layerId: slide.baseLayer.id, object });
    open.history.execute('slide.setQuestion', {
      slideId: slide.id,
      question: {
        ...question,
        choices: [
          ...question.choices,
          { id: createId('choice'), object: object.id, correct: false, points: 0, feedback: '' },
        ],
      },
    });
  });
}

/** Delete a choice and its object. */
export function deleteChoice(open: OpenProject, objectId: string) {
  step('Delete choice', () => open.history.execute('object.remove', { objectIds: [objectId] }));
}

/**
 * Move a choice up or down the list. Their objects swap places on the slide,
 * so the slide reads in the question's order.
 */
export function moveChoice(
  open: OpenProject,
  slide: Slide,
  question: Question,
  from: number,
  to: number,
) {
  const a = question.choices[from];
  const b = question.choices[to];
  if (!a || !b) return;
  const first = objectOn(slide, a.object);
  const second = objectOn(slide, b.object);
  const choices = [...question.choices];
  choices[from] = b;
  choices[to] = a;
  step('Move choice', () => {
    if (first && second) {
      open.history.execute('object.update', {
        objectId: first.id,
        changes: { frame: { x: second.frame.x, y: second.frame.y } },
      });
      open.history.execute('object.update', {
        objectId: second.id,
        changes: { frame: { x: first.frame.x, y: first.frame.y } },
      });
    }
    open.history.execute('slide.setQuestion', {
      slideId: slide.id,
      question: { ...question, choices },
    });
  });
}

/**
 * Switch between multiple choice and multiple response: the marks change, the
 * choices share a button set only for multiple choice, and multiple choice
 * keeps the first correct answer only.
 */
export function setKind(
  open: OpenProject,
  slide: Slide,
  question: Question,
  kind: Question['kind'],
) {
  if (kind === question.kind) return;
  const single = kind === 'multipleChoice';
  const set = single ? createId('obj') : null;
  const firstCorrect = question.choices.findIndex((choice) => choice.correct);
  step('Change question type', () => {
    for (const choice of question.choices) {
      const object = objectOn(slide, choice.object);
      if (!object) continue;
      open.history.execute('object.update', {
        objectId: object.id,
        changes: { buttonSet: set, props: { mark: single ? 'radio' : 'checkbox' } },
      });
    }
    open.history.execute('slide.setQuestion', {
      slideId: slide.id,
      question: {
        ...question,
        kind,
        choices: question.choices.map((choice, index) => ({
          ...choice,
          correct: single ? index === firstCorrect : choice.correct,
        })),
      },
    });
  });
}

/** Mark a choice right (multiple choice: the only right one) or, for multiple response, not. */
export function setCorrect(
  open: OpenProject,
  slide: Slide,
  question: Question,
  index: number,
  on: boolean,
) {
  const choices = question.choices.map((choice, i) =>
    question.kind === 'multipleChoice'
      ? { ...choice, correct: i === index ? on : on ? false : choice.correct }
      : i === index
        ? { ...choice, correct: on }
        : choice,
  );
  setQuestion(open, slide, { ...question, choices }, 'Change correct answer');
}
