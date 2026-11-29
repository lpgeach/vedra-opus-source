import {
  createEmptyProject,
  createGroupObject,
  createId,
  createLayer,
  createScene,
  createShapeObject,
  createSlide,
  createTextObject,
  plainRichText,
} from '@vedraopus/model';
import { describe, expect, it } from 'vitest';
import { courseDataCsv, csvCell, scriptRows } from './course-export';

/** Script and course-data export (docs/briefs/B41-script-data-review.md, part A). */

function course() {
  const project = createEmptyProject('Exported');
  const first = project.scenes[0]!.slides[0]!;
  first.title = 'Welcome';
  const words = createTextObject('Hello there', {}, 'Greeting');
  words.a11y.altText = 'A greeting';
  first.baseLayer.objects.push(
    words,
    createGroupObject([createShapeObject({ kind: 'rect' }, {}, 'Box')], 'Pair'),
  );
  const layer = createLayer('More');
  layer.objects.push(createTextObject('On a layer'));
  first.layers.push(layer);
  first.notes = plainRichText('Say hello warmly');
  first.triggers.push({
    id: createId('trigger'),
    owner: { kind: 'object', id: words.id },
    event: { type: 'click', object: words.id },
    action: { type: 'jumpToSlide', target: { kind: 'next' } },
    conditions: null,
    otherwise: null,
    enabled: true,
  });
  project.scenes.push({ ...createScene('Part two'), slides: [createSlide('Second')] });
  project.variables.push({ id: createId('var'), name: 'Score', type: 'number', default: 0 });
  return project;
}

describe('scriptRows', () => {
  it('gives each slide, in course order, its words on screen and its notes', () => {
    expect(scriptRows(course())).toEqual([
      {
        number: 1,
        title: 'Welcome',
        scene: 'Untitled Scene',
        onScreen: ['Hello there', 'On a layer'],
        notes: 'Say hello warmly',
      },
      { number: 2, title: 'Second', scene: 'Part two', onScreen: [], notes: '' },
    ]);
  });
});

describe('courseDataCsv', () => {
  it('has a row for every slide, object (groups’ members too), trigger and variable', () => {
    const lines = courseDataCsv(course()).trim().split('\r\n');
    expect(lines[0]).toBe(
      'Type,Scene,Slide number,Slide,Layer,Name,Kind,Start (s),Length (s),Alt text,Details',
    );
    const types = lines.slice(1).map((line) => line.split(',')[0]);
    expect(types).toEqual([
      'Slide',
      'Object',
      'Object',
      'Object',
      'Object',
      'Trigger',
      'Slide',
      'Variable',
    ]);
    expect(lines).toContainEqual(
      expect.stringContaining('Object,Untitled Scene,1,Welcome,Base Layer,Greeting,Text box'),
    );
    expect(lines).toContainEqual(expect.stringContaining(',Box,Shape,'));
    expect(lines).toContainEqual(expect.stringContaining('In Pair'));
    expect(lines).toContainEqual(expect.stringContaining(',More,'));
    expect(lines.find((line) => line.startsWith('Trigger'))).toContain('Jump to the next slide');
    expect(lines.at(-1)).toBe('Variable,,,,,Score,number,,,,Starts as 0');
  });
});

describe('csvCell', () => {
  it('quotes commas, quotes and line breaks, and never lets a cell run as a formula', () => {
    expect(csvCell('plain')).toBe('plain');
    expect(csvCell('a, b')).toBe('"a, b"');
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell('two\nlines')).toBe('"two\nlines"');
    expect(csvCell('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`);
    expect(csvCell('+1')).toBe("'+1");
    expect(csvCell('-2')).toBe("'-2");
    expect(csvCell('@sum')).toBe("'@sum");
    expect(csvCell(-2)).toBe('-2');
  });
});
