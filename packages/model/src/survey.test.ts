import { describe, expect, it } from 'vitest';
import {
  cloneSlide,
  createEmptyProject,
  createGroupObject,
  createHistory,
  createQuestionSlide,
  createTextEntryObject,
  isChoiceQuestion,
  isSurveyQuestion,
  migrateToCurrent,
  parseProject,
  pickedFrom,
  ProjectValidationError,
  questionObjects,
} from './index';
import type { Project, Question, SurveyKind } from './index';

/** Survey question types (docs/briefs/P7.3-survey-types.md). */

const issues = (project: Project): string[] => {
  try {
    parseProject(JSON.parse(JSON.stringify(project)));
    return [];
  } catch (error) {
    if (error instanceof ProjectValidationError) return error.issues.map((issue) => issue.message);
    throw error;
  }
};

const STEP_A: SurveyKind[] = ['pickOne', 'pickMany', 'shortAnswer', 'essay', 'howMany'];

function surveyProject(kind: SurveyKind) {
  const project = createEmptyProject('Survey');
  const slide = createQuestionSlide(kind, project.stage);
  project.scenes[0]!.slides = [slide];
  return { project, slide, question: slide.question! };
}

describe('survey questions in the saved format', () => {
  it.each(STEP_A)('makes a valid %s slide with no score, attempts or right answer', (kind) => {
    const { project, question } = surveyProject(kind);
    expect(issues(project)).toEqual([]);
    expect(isSurveyQuestion(question)).toBe(true);
    expect(isChoiceQuestion(question)).toBe(false);
    expect(question).not.toHaveProperty('scoring');
    expect(question).not.toHaveProperty('attempts');
    expect(question.branch).toEqual({ answered: null });
    expect(question.feedback).toEqual({ by: 'question', answered: 'Thank you.' });
  });

  it('gives pick one its choices one button set, and pick many none', () => {
    const one = surveyProject('pickOne').slide;
    const many = surveyProject('pickMany').slide;
    const sets = (slide: typeof one) =>
      slide.baseLayer.objects.filter((o) => o.type === 'choice').map((o) => o.buttonSet);
    expect(new Set(sets(one)).size).toBe(1);
    expect(sets(one)[0]).not.toBeNull();
    expect(sets(many)).toEqual([null, null, null]);
    expect(pickedFrom(one.question!)).toHaveLength(3);
    expect(pickedFrom(surveyProject('essay').question)).toEqual([]);
  });

  it('makes an essay’s entry multiline, and the others one line (how many numeric)', () => {
    const entryOf = (kind: SurveyKind) => {
      const { slide } = surveyProject(kind);
      const entry = slide.baseLayer.objects.find((o) => o.type === 'textEntry');
      return entry?.type === 'textEntry' ? entry.props : null;
    };
    expect(entryOf('essay')).toMatchObject({ multiline: true, numeric: false });
    expect(entryOf('shortAnswer')).toMatchObject({ multiline: false, numeric: false });
    expect(entryOf('howMany')).toMatchObject({ multiline: false, numeric: true });
  });

  it('refuses graded fields on a survey question, and survey fields on a graded one', () => {
    const { project, slide } = surveyProject('pickOne');
    const graded = (slide.question as Question & Record<string, unknown>)!;
    graded['scoring'] = { by: 'question', points: 10 };
    expect(issues(project).length).toBeGreaterThan(0);
    delete graded['scoring'];
    expect(issues(project)).toEqual([]);
    (graded as Record<string, unknown>)['choices'] = [
      { id: 'c1', object: slide.baseLayer.objects[1]!.id, correct: true },
    ];
    expect(issues(project).length).toBeGreaterThan(0);

    const other = surveyProject('shortAnswer');
    (other.question as unknown as Record<string, unknown>)['branch'] = {
      correct: null,
      incorrect: null,
    };
    expect(issues(other.project).length).toBeGreaterThan(0);
  });

  it('checks the parts’ object types: a short answer’s entry must be a text entry', () => {
    const { project, slide, question } = surveyProject('shortAnswer');
    if (question.kind !== 'shortAnswer') throw new Error('kind');
    question.entry = question.prompt;
    expect(issues(project)).toContain('the text entry must be a textEntry object');
    question.entry = slide.baseLayer.objects.find((o) => o.type === 'textEntry')!.id;
    expect(issues(project)).toEqual([]);
  });

  it('takes a deleted part out of the question, and copies with new choice ids', () => {
    const { project, slide, question } = surveyProject('pickMany');
    const history = createHistory(project);
    const victim = questionObjects(question).find((part) => part.role === 'choice')!.id;
    history.execute('object.remove', { objectIds: [victim] });
    const after = history.project.scenes[0]!.slides[0]!.question!;
    expect(pickedFrom(after)).toHaveLength(2);
    history.undo();
    expect(pickedFrom(history.project.scenes[0]!.slides[0]!.question!)).toHaveLength(3);

    const copy = cloneSlide(slide);
    const ids = pickedFrom(question).map((choice) => choice.id);
    const copied = pickedFrom(copy.question!);
    expect(copied).toHaveLength(3);
    expect(copied.some((choice) => ids.includes(choice.id))).toBe(false);
    const copyObjects = new Set(copy.baseLayer.objects.map((o) => o.id));
    expect(copied.every((choice) => copyObjects.has(choice.object))).toBe(true);
  });
});

describe('format 15: text entries may be multiline', () => {
  it('gives every text entry of a format-14 project `multiline: false`, inside groups too', () => {
    const project = createEmptyProject('Old');
    const slide = createQuestionSlide('fillInBlank', project.stage);
    const loose = createTextEntryObject({}, true);
    project.scenes[0]!.slides = [slide];
    slide.layers.push({
      ...slide.baseLayer,
      id: 'layer-x',
      name: 'Layer',
      objects: [createGroupObject([loose])],
    });
    const v14 = JSON.parse(JSON.stringify(project)) as Record<string, unknown>;
    v14['formatVersion'] = 14;
    const strip = (value: unknown): void => {
      if (Array.isArray(value)) value.forEach(strip);
      else if (value && typeof value === 'object') {
        const record = value as Record<string, unknown>;
        if (record['type'] === 'textEntry') {
          delete (record['props'] as Record<string, unknown>)['multiline'];
        }
        Object.values(record).forEach(strip);
      }
    };
    strip(v14);
    expect(JSON.stringify(v14)).not.toContain('multiline');

    const migrated = migrateToCurrent(v14) as Record<string, unknown>;
    expect(migrated['formatVersion']).toBe(15);
    const loaded = parseProject(migrated);
    const entries: unknown[] = [];
    const collect = (value: unknown): void => {
      if (Array.isArray(value)) value.forEach(collect);
      else if (value && typeof value === 'object') {
        const record = value as Record<string, unknown>;
        if (record['type'] === 'textEntry') entries.push(record['props']);
        Object.values(record).forEach(collect);
      }
    };
    collect(loaded);
    expect(entries).toHaveLength(2);
    expect(entries).toEqual([
      expect.objectContaining({ multiline: false }),
      expect.objectContaining({ multiline: false, numeric: true }),
    ]);
  });
});
