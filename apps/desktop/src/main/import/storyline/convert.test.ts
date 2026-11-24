import { forEachObject, parseProject, serializeProject } from '@vedraopus/model';
import type { Project, SceneObject, Slide } from '@vedraopus/model';
import { describe, expect, it } from 'vitest';
import { convertStoryline, isoSeconds } from './convert';
import type { PlacedMedia } from './convert';
import { resolveMedia } from './media';
import { IDS, testStoryPackage } from './test-story';

const HASH = 'a'.repeat(64);

function convert() {
  const pkg = testStoryPackage();
  const media = (g: string): PlacedMedia | null =>
    g === IDS.picture ? { hash: HASH, kind: 'image' } : null;
  const result = convertStoryline(pkg, { fileName: 'Test course', media });
  result.project.assets = {
    [HASH]: {
      kind: 'image',
      fileName: 'dot.png',
      ext: 'png',
      mimeType: 'image/png',
      byteLength: 70,
    },
  };
  return result;
}

const slides = (project: Project) => project.scenes.flatMap((scene) => scene.slides);
const named = (slide: Slide, name: string): SceneObject => {
  let found: SceneObject | undefined;
  for (const layer of [slide.baseLayer, ...slide.layers]) {
    forEachObject(layer.objects, (object) => {
      if (object.name === name) found = object;
    });
  }
  if (!found) throw new Error(`no object ${name}`);
  return found;
};
const words = (object: SceneObject) =>
  JSON.stringify(object.type === 'text' || object.type === 'shape' ? object.props.text : null);

describe('converting a .story course', () => {
  it('makes a valid project: scenes, slides, stage, theme and variables', () => {
    const { project } = convert();
    expect(() => parseProject(JSON.parse(serializeProject(project)))).not.toThrow();
    expect(project.scenes.map((scene) => scene.title)).toEqual(['Getting started']);
    expect(slides(project).map((slide) => slide.title)).toEqual(['Welcome', 'Goodbye']);
    expect(project.stage).toEqual({ width: 960, height: 540 });
    // The master's scheme becomes the theme: dk1 the text, lt1 the background.
    expect(project.theme.colors).toMatchObject({
      text: '#111111',
      background: '#ffffff',
      accent1: '#ff8800',
      accent2: '#0088ff',
    });
    // User variables only, with their types and defaults.
    expect(
      project.variables.map(({ name, type, default: value }) => ({ name, type, value })),
    ).toEqual([
      { name: 'Seen', type: 'boolean', value: false },
      { name: 'Score', type: 'number', value: 0 },
    ]);
  });

  it('brings across objects: text with its marks, shapes with fills, pictures, and timing', () => {
    const { project } = convert();
    const [welcome, goodbye] = slides(project);
    const title = named(welcome!, 'Title');
    expect(title.type).toBe('text');
    expect(title.frame).toMatchObject({ x: 40, y: 30, width: 860, height: 60 });
    expect(words(title)).toContain('Welcome aboard');
    expect(words(title)).toContain('"bold"');
    // 30 points is 40 stage pixels.
    expect(words(title)).toContain('"fontSize":40');
    expect(words(title)).toContain('#ffcc00');
    expect(title.animations.entrance).toMatchObject({
      kind: 'fly',
      direction: 'bottom',
      duration: 0.75,
    });
    const button = named(welcome!, 'Next button');
    expect(button.type).toBe('shape');
    if (button.type !== 'shape') return;
    expect(button.props.appearance.fill).toEqual({ kind: 'solid', color: { theme: 'accent1' } });
    expect(button.timing).toEqual({ start: 1, duration: 'untilEnd' });
    const dot = named(welcome!, 'Dot');
    expect(dot).toMatchObject({ type: 'image', props: { asset: HASH } });
    expect(named(goodbye!, 'Back').type).toBe('shape');
  });

  it('gives each slide its background: its own, else its layout’s or master’s; and the master’s objects', () => {
    const { project } = convert();
    const [welcome, goodbye] = slides(project);
    const back = (slide: Slide) => slide.baseLayer.objects[0]!;
    expect(back(welcome!)).toMatchObject({
      name: 'Background',
      type: 'shape',
      locked: true,
      props: { appearance: { fill: { kind: 'solid', color: '#102030' } } },
    });
    expect(back(goodbye!)).toMatchObject({
      type: 'shape',
      props: { appearance: { fill: { kind: 'solid', color: { theme: 'accent2' } } } },
    });
    // The master's own text shows on every slide; text with no colour takes the master's default.
    expect(words(named(welcome!, 'Logo text'))).toContain('Our logo');
    expect(words(named(goodbye!, 'Logo text'))).toContain('Our logo');
  });

  it('keeps states, layers and the slide’s timeline', () => {
    const { project } = convert();
    const [welcome] = slides(project);
    const button = named(welcome!, 'Next button');
    expect(button.states.map((state) => state.id)).toEqual(['normal', 'hover', 'Done']);
    expect(button.states[1]!.overrides).toEqual({
      appearance: { fill: { kind: 'solid', color: { theme: 'accent2' } } },
    });
    expect(JSON.stringify(button.states[2]!.overrides.text)).toContain('Done!');
    expect(welcome!.baseLayer.timeline.duration).toBe(8);
    expect(welcome!.layers).toHaveLength(1);
    expect(welcome!.layers[0]).toMatchObject({
      name: 'More',
      timeline: { duration: 3 },
      properties: { pauseBaseTimeline: true, blockBaseClicks: true },
    });
  });

  it('turns triggers into ours, with their conditions', () => {
    const { project } = convert();
    const [welcome, goodbye] = slides(project);
    const button = named(welcome!, 'Next button');
    const dot = named(welcome!, 'Dot');
    const detail = named(welcome!, 'Detail');
    const [score, seen] = [project.variables[1]!, project.variables[0]!];
    const simple = welcome!.triggers.map(({ owner, event, action, conditions }) => ({
      owner,
      event,
      action,
      conditions,
    }));
    expect(simple).toEqual(
      expect.arrayContaining([
        {
          owner: { kind: 'object', id: button.id },
          event: { type: 'click', object: button.id },
          action: { type: 'changeState', object: button.id, state: 'Done' },
          conditions: null,
        },
        {
          owner: { kind: 'object', id: button.id },
          event: { type: 'click', object: button.id },
          action: { type: 'jumpToSlide', target: { kind: 'next' } },
          conditions: null,
        },
        {
          owner: { kind: 'object', id: dot.id },
          event: { type: 'click', object: dot.id },
          action: { type: 'showLayer', layer: welcome!.layers[0]!.id },
          conditions: null,
        },
        {
          owner: { kind: 'object', id: detail.id },
          event: { type: 'click', object: detail.id },
          action: { type: 'hideLayer', layer: welcome!.layers[0]!.id },
          conditions: null,
        },
        {
          owner: { kind: 'slide', id: welcome!.id },
          event: { type: 'timelineStart', layer: welcome!.baseLayer.id },
          action: {
            type: 'setVariable',
            variable: score.id,
            operator: 'add',
            operand: { kind: 'literal', value: 1 },
          },
          conditions: {
            combine: 'and',
            items: [
              {
                subject: 'variable',
                variable: seen.id,
                operator: '==',
                value: { kind: 'literal', value: true },
              },
            ],
          },
        },
      ]),
    );
    expect(goodbye!.triggers[0]!.action).toEqual({
      type: 'jumpToSlide',
      target: { kind: 'slide', slide: welcome!.id },
    });
    // A built-in state a trigger names but the object never defined is given to it.
    const back = named(goodbye!, 'Back');
    expect(back.states.map((state) => state.id)).toEqual(['normal', 'hidden']);
    expect(goodbye!.triggers[1]!.action).toEqual({
      type: 'changeState',
      object: back.id,
      state: 'hidden',
    });
  });

  it('keeps notes, and reports what has no counterpart yet', () => {
    const { project, report } = convert();
    expect(JSON.stringify(slides(project)[0]!.notes)).toContain('Say hello.');
    expect(JSON.stringify(slides(project)[0]!.notes)).toContain('Then go on.');
    expect(report).toEqual([
      { slide: 2, outcome: 'skipped', what: '“Volume slider” (a slider) is not imported yet' },
    ]);
  });

  it('reads the format’s durations', () => {
    expect(isoSeconds('PT0.75S')).toBe(0.75);
    expect(isoSeconds('PT1M1S')).toBe(61);
    expect(isoSeconds('nonsense')).toBe(0);
  });
});

describe('finding media files', () => {
  it('matches an item to the file its parts list, of its type and recorded size; never an unlisted extra', () => {
    const resolved = resolveMedia(testStoryPackage());
    expect(resolved.files.get(IDS.picture)).toBe('story/media/R1picture.png');
    expect(resolved.guessed).toBe(0);
    expect([...resolved.files.values()]).not.toContain('story/media/R2extra.jpg');
  });

  it('takes the file of the right size among several the part lists, and settles each file on one item', () => {
    const pkg = {
      xml: new Map([
        [
          'story/story.xml',
          '<story><media g="11111111-1111-4111-8111-111111111111" type="Png" displayName="a.png" bytes="10" /><media g="22222222-2222-4222-8222-222222222222" type="Png" displayName="b.png" bytes="20" /></story>',
        ],
        [
          'story/slides/slide.xml',
          '<sld><pic assetG="11111111-1111-4111-8111-111111111111" /><pic assetG="22222222-2222-4222-8222-222222222222" /></sld>',
        ],
        [
          'story/slides/_rels/slide.xml.rels',
          '<Relationships><Relationship Type="media" Target="/story/media/Rx.png" Id="R1" /><Relationship Type="media" Target="/story/media/Ry.png" Id="R2" /></Relationships>',
        ],
      ]),
      media: new Map([
        ['story/media/Rx.png', 20],
        ['story/media/Ry.png', 10],
      ]),
    };
    const resolved = resolveMedia(pkg);
    expect(resolved.files.get('11111111-1111-4111-8111-111111111111')).toBe('story/media/Ry.png');
    expect(resolved.files.get('22222222-2222-4222-8222-222222222222')).toBe('story/media/Rx.png');
  });
});
