/**
 * The demo course's look and voice (B51, docs/briefs/B51-demo-course.md): restyles
 * apps/desktop/resources/templates/The UK Space Industry in 2026.vedraopus after the European
 * Space Agency's public colours (without its logo or typeface) and re-narrates it with a natural
 * voice (B50), using the app's own code, so the result is a valid current-format course.
 *
 * Needs the natural voices (npm run fetch:kokoro, npm run build:espeak), ffmpeg (npm run
 * fetch:ffmpeg) and a built app (npm run build), for the voice's worker.
 *
 * It starts from the course as it was before B51 (the shipped file is its result), from git:
 *
 *   git show f3536b9:"apps/desktop/resources/templates/The UK Space Industry in 2026.vedraopus" > before.vedraopus
 *   node_modules/.bin/jiti scripts/demo/restyle.ts before.vedraopus <output.vedraopus> [--keep-voice]
 */
import { copyFileSync, mkdtempSync, readFileSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createShapeObject, createTextObject } from '@vedraopus/model';
import type { Project, SceneObject, Slide, TextObject } from '@vedraopus/model';
import { findMediaTools, vendorFolder } from '../../apps/desktop/src/main/media/ffmpeg';
import { packContainer, unpackContainer } from '../../apps/desktop/src/main/project/container';
import { kokoroProvider } from '../../apps/desktop/src/main/speech/kokoro';
import { makeSpeech } from '../../apps/desktop/src/main/speech/make';

const ROOT = join(import.meta.dirname, '..', '..');
const COURSE = 'The UK Space Industry in 2026';
/** The narrator (Luke, 2026-11-30: "go with emma"). */
const VOICE = 'kokoro:bf_emma';

/**
 * The palette, after the European Space Agency's public colours (Luke, 2026-11-30): Deep Space
 * (#003247) and its lighter tint Deep Space −1 (#335E6F) are ESA's published values. ESA's teal
 * is not public, so the teals are our own: a bright one for words and marks on Deep Space, a
 * deep one for buttons, which white words stay readable on. The Credits slide says the course is
 * not affiliated with ESA.
 */
const C = {
  white: '#ffffff',
  body: '#d6e2e7',
  muted: '#8fa9b4',
  teal: '#2bc4b4',
  buttonTeal: '#007d8a',
  deep: '#003247',
  deep1: '#335e6f',
  panel: '#0f4258',
  rule: '#335e6f',
};

/** The old colours and what each becomes. */
const COLOURS: Record<string, string> = {
  '#7dd3fc': C.teal,
  '#38bdf8': C.teal,
  '#2563eb': C.teal,
  '#f59e0b': C.teal,
  '#f59e0b99': `${C.teal}99`,
  '#7c3aed': C.teal,
  '#a78bfa': '#7fdcd2',
  '#c4b5fd': '#b5ece6',
  '#111a33': C.panel,
  '#16213e': C.panel,
  '#1e1b4b': C.panel,
  '#2a1d05': C.panel,
  '#0f172a': '#002536',
  '#334155': C.deep1,
  '#475569': '#5d7f8c',
  '#64748b': C.muted,
  '#cbd5e1': C.body,
  '#f8fafc': C.white,
  '#0b1020': C.deep,
  '#0b102000': `${C.deep}00`,
  '#0b1020b3': `${C.deep}b3`,
  '#0b1020f2': `${C.deep}f2`,
};

/** The course's own margin: its words start at 72 (boxes at 64, with 8 of padding). */
const LEFT = 72;
const WIDTH = 1136;
/** The footer's rule; a slide whose content reaches below it has no footer. */
const FOOTER_Y = 686;

type Doc = TextObject['props']['text'];
type Node = {
  type: string;
  text?: string;
  marks?: Mark[];
  content?: Node[];
  attrs?: Record<string, unknown>;
};
type Mark = { type: string; attrs?: Record<string, unknown> };

/** Every run of text in `doc` given these text-style attributes, kept or replaced; bold if asked. */
function styleRuns(doc: Doc, attrs: Record<string, unknown>, bold?: boolean): Doc {
  const walk = (node: Node): Node => {
    if (node.type === 'text') {
      let marks = (node.marks ?? []).filter((mark) => bold === undefined || mark.type !== 'bold');
      if (bold) marks = [{ type: 'bold' }, ...marks];
      const style = marks.find((mark) => mark.type === 'textStyle');
      const merged = { ...(style?.attrs ?? {}), ...attrs };
      marks = [
        ...marks.filter((mark) => mark.type !== 'textStyle'),
        { type: 'textStyle', attrs: merged },
      ];
      return { ...node, marks };
    }
    return node.content ? { ...node, content: node.content.map(walk) } : node;
  };
  return walk(doc as unknown as Node) as unknown as Doc;
}

/** Every colour in `value` changed as COLOURS says, wherever it is. */
function recolour<T>(value: T): T {
  return JSON.parse(
    JSON.stringify(value).replace(
      /"(#[0-9a-fA-F]{6}(?:[0-9a-fA-F]{2})?)"/g,
      (whole, hex: string) => {
        const to = COLOURS[hex.toLowerCase()];
        return to ? `"${to}"` : whole;
      },
    ),
  ) as T;
}

function text(
  name: string,
  words: string,
  frame: { x: number; y: number; width: number; height: number },
  style: Record<string, unknown>,
  bold = false,
): TextObject {
  const object = createTextObject(words, frame, name);
  object.props.text = styleRuns(object.props.text, style, bold);
  return object;
}

const find = (slide: Slide, name: string) =>
  slide.baseLayer.objects.find((object) => object.name === name);
const named = (slide: Slide, name: string) => {
  const found = find(slide, name);
  if (!found) throw new Error(`"${slide.title}" has no object named "${name}".`);
  return found;
};
const move = (object: SceneObject, frame: Partial<SceneObject['frame']>) =>
  Object.assign(object.frame, frame);
const bottom = (object: SceneObject) => object.frame.y + object.frame.height;

/** A heading in Outfit, white and bold, at `size`. */
function asHeading(object: SceneObject, size: number) {
  if (object.type !== 'text') return;
  object.props.text = styleRuns(
    object.props.text,
    { fontFamily: 'heading', fontSize: size, color: C.white },
    true,
  );
}

/**
 * The header and footer content slides share: the section in small teal capitals over the
 * heading, a thin rule and the course's name at the foot. `heading` is moved to the header's
 * place unless `keepHeading`; the footer is left off when something reaches below it.
 */
function frameSlide(
  slide: Slide,
  section: string,
  { heading = find(slide, 'Heading'), keepHeading = false, left = LEFT } = {},
) {
  const added: SceneObject[] = [];
  const mark = createShapeObject(
    { kind: 'rect' },
    { x: left, y: 30, width: 3, height: 16 },
    'Section mark',
  );
  mark.props.appearance.fill = { kind: 'solid', color: C.teal };
  mark.props.appearance.stroke = null;
  added.push(
    mark,
    text(
      'Section',
      section.toUpperCase(),
      { x: left + 4, y: 23, width: 700, height: 30 },
      { fontSize: 13, color: C.teal, fontFamily: 'body' },
      true,
    ),
  );
  if (heading) {
    if (!keepHeading) move(heading, { x: left - 8, y: 46, height: 64 });
    asHeading(heading, 40);
  }
  if (
    slide.baseLayer.objects.every((object) => bottom(object) <= FOOTER_Y || object.type === 'audio')
  ) {
    const rule = createShapeObject(
      { kind: 'rect' },
      { x: LEFT, y: FOOTER_Y, width: WIDTH, height: 1 },
      'Footer rule',
    );
    rule.props.appearance.fill = { kind: 'solid', color: C.rule };
    rule.props.appearance.stroke = null;
    added.push(
      rule,
      // Its words wholly inside the slide: the box ends at 716, 4 short of the edge.
      text(
        'Footer',
        COURSE,
        { x: LEFT - 8, y: FOOTER_Y + 2, width: 600, height: 28 },
        { fontSize: 11, color: C.muted },
      ),
    );
  }
  // Behind everything else on the slide, so they cover nothing.
  slide.baseLayer.objects.unshift(...added);
}

/** Panels and buttons square-cornered, as ESA's material is. */
function squareCorners(objects: SceneObject[]) {
  for (const object of objects) {
    if (object.type === 'shape' && object.props.geometry.kind === 'roundRect') {
      object.props.geometry = {
        kind: 'roundRect',
        radius: Math.min(object.props.geometry.radius, 4),
      };
    }
    if (object.type === 'button') object.props.cornerRadius = 4;
    if (object.type === 'group') squareCorners(object.children);
  }
}

// ------------------------------------------------------------------ slide by slide

function titleSlide(slide: Slide) {
  const title = named(slide, 'Title');
  if (title.type === 'text') {
    // Two lines at 76 px, set close (1.1) in a box with room under the last line's descenders.
    title.props.text = styleRuns(
      title.props.text,
      { fontFamily: 'heading', fontSize: 76, lineHeight: 1.1 },
      true,
    );
  }
  move(title, { x: 88, y: 306, height: 200 });
  const kicker = named(slide, 'Kicker');
  if (kicker.type === 'text')
    kicker.props.text = styleRuns(kicker.props.text, { color: C.teal, fontSize: 15 }, true);
  move(kicker, { x: 96, y: 270 });
  const subtitle = named(slide, 'Subtitle');
  if (subtitle.type === 'text')
    subtitle.props.text = styleRuns(subtitle.props.text, { color: C.body, fontSize: 22 });
  move(subtitle, { x: 96, y: 516 });
  move(named(slide, 'Begin the journey'), { x: 104, y: 590 });
}

function figuresSlide(slide: Slide) {
  for (const [index, name] of ['Stat 1', 'Stat 2', 'Stat 3', 'Stat 4'].entries()) {
    const box = named(slide, name);
    move(box, { x: LEFT + index * 292, y: 140, width: 260, height: 290 });
    if (box.type === 'shape') {
      box.props.appearance.stroke = null;
      if (box.props.text) {
        // The figure in Outfit, white; the words under it pale; space above for the icon.
        const doc = box.props.text as unknown as Node;
        const filled = (doc.content ?? []).filter((each) => (each.content ?? []).length > 0);
        const [figure, ...rest] = filled;
        const blank: Node = { type: 'paragraph', content: [] };
        box.props.text = {
          ...doc,
          content: [
            blank,
            blank,
            styleRuns(
              figure as never,
              { fontFamily: 'heading', fontSize: 50, color: C.white },
              true,
            ),
            ...rest.map((each) => styleRuns(each as never, { fontSize: 18, color: C.body })),
          ],
        } as never;
      }
    }
  }
  for (const [index, name] of [
    'Banknote icon',
    'Users icon',
    'Network icon',
    'Flask conical icon',
  ].entries()) {
    move(named(slide, name), { x: LEFT + index * 292 + 106, y: 170, width: 48, height: 48 });
  }
  move(named(slide, 'Productivity'), { x: LEFT - 8, y: 460, width: WIDTH + 16 });
  const source = named(slide, 'Source');
  if (source.type === 'text')
    source.props.text = styleRuns(source.props.text, { color: C.muted, fontSize: 13 });
  move(source, { x: LEFT - 8, y: 640 });
}

function mediaSlide(slide: Slide) {
  move(named(slide, 'Earth from the ISS'), { x: LEFT, y: 130, width: 640, height: 360 });
  move(named(slide, 'CubeSat'), { x: 744, y: 130, width: 464, height: 309 });
  const caption = named(slide, 'Photo caption');
  if (caption.type === 'text')
    caption.props.text = styleRuns(caption.props.text, { color: C.muted, fontSize: 14 });
  move(caption, { x: 736, y: 446, width: 480 });
  move(named(slide, 'Uses'), { x: LEFT - 8, y: 506, width: WIDTH + 16, height: 150 });
}

// ------------------------------------------------------------------ the course

const [source, out] = process.argv.slice(2).filter((arg) => !arg.startsWith('--'));
if (!source || !out) throw new Error('restyle.ts <the course before B51> <output.vedraopus>');
const keepVoice = process.argv.includes('--keep-voice');
const work = mkdtempSync(join(tmpdir(), 'vo-demo-'));
let project: Project = await unpackContainer(source, work);

// Headings in Outfit (the app's own typeface) and words in Inter, both SIL Open Font License,
// carried in the course so every learner sees them: ESA's own typeface is not free to embed,
// and Outfit stands in for it. Each is one variable file, every weight in it.
for (const [family, file] of [
  ['Outfit', '@fontsource-variable/outfit/files/outfit-latin-wght-normal.woff2'],
  ['Inter', '@fontsource-variable/inter/files/inter-latin-wght-normal.woff2'],
] as const) {
  const path = join(ROOT, 'node_modules', file);
  const hash = createHash('sha256').update(readFileSync(path)).digest('hex');
  copyFileSync(path, join(work, 'assets', `${hash}.woff2`));
  project.assets[hash] = {
    kind: 'font',
    fileName: `${family}.woff2`,
    ext: 'woff2',
    mimeType: 'font/woff2',
    byteLength: statSync(path).size,
  };
}

project = recolour(project);
// The Credits slide: the new voice, the typeface, and that the look is not ESA's own material.
const HAZEL = 'Spoken by Windows text-to-speech (Microsoft Hazel), made in Vedra Opus.';
const credited = JSON.stringify(project);
if (!credited.includes(HAZEL))
  throw new Error('The Credits slide no longer names the narration as expected.');
project = JSON.parse(
  credited.replace(
    JSON.stringify(HAZEL).slice(1, -1),
    JSON.stringify(
      "Spoken by Emma, a Kokoro natural voice (Apache 2.0 licence), made in Vedra Opus. Type: Outfit and Inter (SIL Open Font License). The look follows the European Space Agency's public colours; this course is not made by, affiliated with or endorsed by ESA, NASA or the UK Space Agency.",
    ).slice(1, -1),
  ),
) as Project;
project.theme.fonts = { heading: 'Outfit', body: 'Inter' };
project.theme.colors = {
  background: C.deep,
  text: C.white,
  accent1: C.buttonTeal,
  accent2: '#7fb9c9',
  accent3: C.teal,
  accent4: '#e0604f',
  accent5: '#2fa36b',
  accent6: C.muted,
};

const everySlide = [
  ...project.scenes.flatMap((scene) =>
    scene.slides.map((slide) => ({ section: scene.title, slide })),
  ),
  ...project.banks.flatMap((bank) =>
    bank.slides.map((slide) => ({ section: 'Knowledge check', slide })),
  ),
];
const slide = (title: string) => {
  const found = everySlide.find((each) => each.slide.title === title);
  if (!found) throw new Error(`No slide "${title}".`);
  return found.slide;
};

for (const { section, slide: each } of everySlide) {
  each.properties.background = { kind: 'solid', color: C.deep };
  squareCorners([...each.baseLayer.objects, ...each.layers.flatMap((layer) => layer.objects)]);
  for (const layer of each.layers)
    for (const object of layer.objects) if (object.name === 'Heading') asHeading(object, 32);
  const heading = find(each, 'Heading');
  const question = find(each, 'Question');
  if (each.title === COURSE || each.title === 'Mission complete') continue;
  if (question) {
    frameSlide(each, section, { heading: question, keepHeading: true, left: 110 });
    asHeading(question, 30);
  } else if (each.title === 'Your results') {
    frameSlide(each, section, { keepHeading: true, left: 110 });
  } else if (each.title === 'Where it happens') {
    frameSlide(each, section, { left: 628 });
  } else if (heading) {
    frameSlide(each, section);
  }
}
for (const master of project.masters) {
  squareCorners([
    ...master.layer.objects,
    ...master.layouts.flatMap((layout) => layout.layer.objects),
  ]);
}

// The table's heading row no taller than its words need.
const table = find(slide('Upstream and downstream'), 'Table');
if (table?.type === 'table') table.props.rows[0]!.height = 0.55;

titleSlide(slide(COURSE));
figuresSlide(slide('An £18.6 billion industry'));
mediaSlide(slide('Small satellites, big business'));
asHeading(named(slide('Mission complete'), 'Heading'), 48);

// ------------------------------------------------------------------ the narration, in Emma's voice

if (!keepVoice) {
  const tools = findMediaTools([vendorFolder(ROOT)]);
  if (!tools) throw new Error('No ffmpeg: npm run fetch:ffmpeg first.');
  const voice = kokoroProvider(
    join(ROOT, 'vendor/kokoro'),
    join(ROOT, 'apps/desktop/out/main/kokoro-worker.js'),
  );
  // The voice's worker does not hold the program open (in the app, the app does): this does.
  setInterval(() => undefined, 60_000);
  for (const { slide: each } of everySlide) {
    for (const layer of [each.baseLayer, ...each.layers]) {
      for (const object of layer.objects) {
        if (object.type !== 'audio' || !object.props.speech) continue;
        const was = object.props.length;
        const made = await makeSpeech(
          work,
          voice,
          { ...object.props.speech, voice: VOICE },
          { tools, refusePatented: true },
        );
        const length = made.meta.duration ?? was;
        project.assets[made.hash] = made.meta;
        object.props.asset = made.hash;
        object.props.length = length;
        object.props.speech = { ...object.props.speech, voice: VOICE };
        // Captions keep their places in what is said: scaled to the new length.
        const scale = length / was;
        object.props.captions = object.props.captions.map((cue) => ({
          ...cue,
          start: Math.min(cue.start * scale, length - 0.1),
          end: Math.min(cue.end * scale, length),
        }));
        if (
          typeof object.timing.duration === 'number' &&
          Math.abs(object.timing.duration - was) < 0.5
        ) {
          object.timing.duration = length;
        }
        // A timeline that ran to the end of the old narration runs to the end of the new one.
        const end = object.timing.start + was;
        if (layer.timeline.duration >= end - 0.05) {
          // To a tenth of a second, up, so it still covers the sound: the editor shows the length.
          layer.timeline.duration = Math.max(
            1,
            Math.ceil((layer.timeline.duration + (length - was)) * 10) / 10,
          );
        }
        console.log(`${each.title}: ${was.toFixed(1)} s → ${length.toFixed(1)} s`);
      }
    }
  }
  // The old narration's files, no longer used, are left out of the course. Fonts stay: a course
  // uses them by name, not by their files (B47).
  const used = JSON.stringify({ ...project, assets: {} });
  for (const [hash, meta] of Object.entries(project.assets)) {
    if (meta.kind !== 'font' && !used.includes(hash)) delete project.assets[hash];
  }
}

const { version } = JSON.parse(readFileSync(join(ROOT, 'apps/desktop/package.json'), 'utf8')) as {
  version: string;
};
await packContainer(project, work, out, {
  formatVersion: project.formatVersion,
  appVersion: version,
  createdAt: '2026-11-24T09:42:42.757Z',
  modifiedAt: new Date().toISOString(),
});
console.log(`Written ${out}`);
process.exit(0);
