/**
 * A PowerPoint deck's parts as a new project (docs/briefs/P11.1-pptx-import.md,
 * part A). Pure: the caller reads the zip and stores the pictures.
 */
import { createEmptyProject, createSlide } from '@vedraopus/model';
import type { Frame, Project, Slide } from '@vedraopus/model';
import { readTree } from './shapes';
import type { PlaceholderKey, ReportItem, ShapeContext } from './shapes';
import { readTheme } from './style';
import { defaultsFrom, PLAIN_TEXT, plainWords, readTextBody } from './text';
import type { TextDefaults } from './text';
import {
  all,
  attr,
  localName,
  numberAttr,
  one,
  path,
  PptxError,
  px,
  readPart,
  relationships,
  relAttr,
  text,
} from './xml';
import type { XmlElement } from './xml';

/** Picture types a course shows; anything else is reported (part D draws it). */
const PICTURE_TYPES = new Set(['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg']);

export interface ConvertOptions {
  /** The file's name without its extension: the course title when the deck has none. */
  fileName: string;
  /** Store a picture's bytes in the project's media, returning its asset hash. */
  storePicture(picture: { name: string; ext: string; bytes: Uint8Array }): { hash: string };
}

export interface ConvertResult {
  project: Project;
  report: ReportItem[];
}

const TITLE_TYPES = new Set(['title', 'ctrTitle']);

/** The placeholders of a layout or master, with their positions and list styles. */
function placeholdersOf(root: XmlElement | undefined) {
  const found: {
    key: PlaceholderKey;
    xfrm: XmlElement | undefined;
    lstStyle: XmlElement | undefined;
  }[] = [];
  for (const sp of all(path(root, 'cSld', 'spTree'), 'sp')) {
    const ph = path(sp, 'nvSpPr', 'nvPr', 'ph');
    if (!ph) continue;
    found.push({
      key: { type: attr(ph, 'type') ?? 'body', idx: attr(ph, 'idx') ?? null },
      xfrm: path(sp, 'spPr', 'xfrm'),
      lstStyle: path(sp, 'txBody', 'lstStyle'),
    });
  }
  return found;
}

/** The placeholder a slide's placeholder takes after: by index, else by kind (titles match titles). */
function matching<T extends { key: PlaceholderKey }>(
  candidates: T[],
  key: PlaceholderKey,
): T | undefined {
  const sameKind = (a: string, b: string) => a === b || (TITLE_TYPES.has(a) && TITLE_TYPES.has(b));
  return (
    (key.idx !== null ? candidates.find((each) => each.key.idx === key.idx) : undefined) ??
    candidates.find((each) => sameKind(each.key.type, key.type))
  );
}

export function convertPptx(
  parts: ReadonlyMap<string, Uint8Array>,
  options: ConvertOptions,
): ConvertResult {
  if (!parts.has('[Content_Types].xml')) {
    throw new PptxError('This is not a PowerPoint presentation (.pptx).');
  }
  const rootRels = relationships(parts, '');
  const main = [...rootRels.values()].find((rel) => rel.type === 'officeDocument');
  if (!main || !parts.has(main.target)) throw new PptxError('This file has no presentation in it.');
  const presentation = readPart(parts, main.target);
  if (localName(presentation.name) !== 'presentation') {
    throw new PptxError(
      'This is an Office file, but not a presentation: open it in its own program.',
    );
  }
  const presRels = relationships(parts, main.target);
  const report: ReportItem[] = [];

  // The course: its title, stage and theme.
  const project = createEmptyProject(options.fileName);
  const core = parts.has('docProps/core.xml') ? readPart(parts, 'docProps/core.xml') : undefined;
  const title = text(one(core, 'title')).trim();
  if (title) project.title = title;
  const size = one(presentation, 'sldSz');
  project.stage = {
    width: Math.max(1, Math.round(px(numberAttr(size, 'cx', 12192000)))),
    height: Math.max(1, Math.round(px(numberAttr(size, 'cy', 6858000)))),
  };
  const themeRel = [...presRels.values()].find((rel) => rel.type === 'theme');
  const { palette, theme } = readTheme(
    themeRel ? readPart(parts, themeRel.target) : undefined,
    project.theme,
  );
  project.theme = theme;
  const deckDefaults = defaultsFrom(one(presentation, 'defaultTextStyle'), palette, PLAIN_TEXT);

  const slides: Slide[] = [];
  const slideIds = all(one(presentation, 'sldIdLst'), 'sldId');
  slideIds.forEach((sldId, index) => {
    const number = index + 1;
    const rel = presRels.get(relAttr(sldId, 'id') ?? '');
    if (!rel || !parts.has(rel.target)) {
      report.push({
        slide: number,
        outcome: 'skipped',
        what: 'The slide is missing from the file',
      });
      return;
    }
    slides.push(readSlide(parts, rel.target, number, { palette, deckDefaults, report, options }));
  });
  if (slides.length === 0) throw new PptxError('This presentation has no slides.');
  project.scenes[0]!.slides = slides;
  return { project, report };
}

function readSlide(
  parts: ReadonlyMap<string, Uint8Array>,
  partName: string,
  number: number,
  deck: {
    palette: Record<string, string>;
    deckDefaults: TextDefaults;
    report: ReportItem[];
    options: ConvertOptions;
  },
): Slide {
  const xml = readPart(parts, partName);
  const rels = relationships(parts, partName);
  const layoutRel = [...rels.values()].find((rel) => rel.type === 'slideLayout');
  const layout =
    layoutRel && parts.has(layoutRel.target) ? readPart(parts, layoutRel.target) : undefined;
  const masterRel = layoutRel
    ? [...relationships(parts, layoutRel.target).values()].find((rel) => rel.type === 'slideMaster')
    : undefined;
  const master =
    masterRel && parts.has(masterRel.target) ? readPart(parts, masterRel.target) : undefined;
  const layoutPlaceholders = placeholdersOf(layout);
  const masterPlaceholders = placeholdersOf(master);
  const styles = one(master, 'txStyles');

  const frameOf = (xfrm: XmlElement | undefined): Frame | undefined => {
    if (!xfrm) return undefined;
    const off = one(xfrm, 'off');
    const ext = one(xfrm, 'ext');
    return {
      x: px(numberAttr(off, 'x')),
      y: px(numberAttr(off, 'y')),
      width: px(numberAttr(ext, 'cx')),
      height: px(numberAttr(ext, 'cy')),
      rotation: numberAttr(xfrm, 'rot') / 60000,
    };
  };

  const context: ShapeContext = {
    palette: deck.palette,
    slide: number,
    inheritedFrame: (key) =>
      frameOf(matching(layoutPlaceholders, key)?.xfrm) ??
      frameOf(matching(masterPlaceholders, key)?.xfrm),
    textDefaults: (key) => {
      if (!key) return defaultsFrom(one(styles, 'otherStyle'), deck.palette, deck.deckDefaults);
      const style = TITLE_TYPES.has(key.type)
        ? 'titleStyle'
        : ['body', 'obj', 'subTitle'].includes(key.type) || key.idx
          ? 'bodyStyle'
          : 'otherStyle';
      let defaults = defaultsFrom(one(styles, style), deck.palette, deck.deckDefaults);
      // A subtitle has no bullets, whatever the body style says.
      if (key.type === 'subTitle' || TITLE_TYPES.has(key.type))
        defaults = { ...defaults, bullets: [] };
      defaults = defaultsFrom(matching(masterPlaceholders, key)?.lstStyle, deck.palette, defaults);
      return defaultsFrom(matching(layoutPlaceholders, key)?.lstStyle, deck.palette, defaults);
    },
    picture: (relId) => {
      const rel = rels.get(relId);
      if (!rel || rel.external) return null;
      const bytes = parts.get(rel.target);
      if (!bytes) return null;
      const name = rel.target.split('/').pop()!;
      const ext = (name.split('.').pop() ?? '').toLowerCase();
      if (!PICTURE_TYPES.has(ext)) return { unsupported: ext.toUpperCase() || 'unknown' };
      return deck.options.storePicture({ name, ext: ext === 'jpeg' ? 'jpg' : ext, bytes });
    },
    report: (item) => deck.report.push({ ...item, slide: number }),
  };

  const tree = path(xml, 'cSld', 'spTree');
  const objects = readTree(tree, context);
  const titleShape = all(tree, 'sp').find((sp) =>
    TITLE_TYPES.has(attr(path(sp, 'nvSpPr', 'nvPr', 'ph'), 'type') ?? ''),
  );
  const slide = createSlide(plainWords(one(titleShape, 'txBody')) || `Slide ${number}`);
  slide.baseLayer.objects = objects;
  if (attr(xml, 'show') === '0') {
    deck.report.push({
      slide: number,
      outcome: 'approximated',
      what: 'The slide is hidden in PowerPoint; it is shown here',
    });
  }

  // Its notes: the notes slide's body placeholder.
  const notesRel = [...rels.values()].find((rel) => rel.type === 'notesSlide');
  if (notesRel && parts.has(notesRel.target)) {
    const notes = readPart(parts, notesRel.target);
    const body = all(path(notes, 'cSld', 'spTree'), 'sp').find(
      (sp) => attr(path(sp, 'nvSpPr', 'nvPr', 'ph'), 'type') === 'body',
    );
    const words = one(body, 'txBody');
    if (plainWords(words))
      slide.notes = readTextBody(words, deck.palette, { ...PLAIN_TEXT, bullets: [] });
  }
  return slide;
}
