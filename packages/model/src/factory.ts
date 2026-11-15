import { createId } from './ids';
import { FORMAT_VERSION } from './schema';
import type {
  Appearance,
  AssetHash,
  ButtonObject,
  Frame,
  GroupObject,
  ImageObject,
  Layer,
  ObjectState,
  Project,
  RichText,
  Scene,
  SceneObject,
  ShapeGeometry,
  ShapeObject,
  Slide,
  TextObject,
  Theme,
} from './schema';

export const DEFAULT_STAGE = { width: 1280, height: 720 } as const;
export const DEFAULT_TIMELINE_DURATION = 5;

export const DEFAULT_THEME: Theme = {
  colors: {
    background: '#ffffff',
    text: '#1c2024',
    accent1: '#2f6fed',
    accent2: '#12a594',
    accent3: '#f5a524',
    accent4: '#e5484d',
    accent5: '#8e4ec6',
    accent6: '#60656c',
  },
  fonts: { heading: 'Inter', body: 'Inter' },
};

export function emptyRichText(): RichText {
  return { type: 'doc', content: [] };
}

/** The mandatory `normal` state every object starts with. */
export function normalState(): ObjectState {
  return { id: 'normal', name: 'Normal', overrides: {} };
}

export function createLayer(name: string): Layer {
  return {
    id: createId('layer'),
    name,
    objects: [],
    timeline: { duration: DEFAULT_TIMELINE_DURATION, cuePoints: [] },
    properties: {
      hideOtherLayers: true,
      hideBaseObjects: false,
      pauseBaseTimeline: false,
      blockBaseClicks: false,
      allowSeek: true,
      onRevisit: 'auto',
    },
  };
}

export function createSlide(title = 'Untitled Slide'): Slide {
  return {
    id: createId('slide'),
    title,
    layoutId: null,
    baseLayer: createLayer('Base Layer'),
    layers: [],
    notes: emptyRichText(),
    properties: { advance: 'user', onRevisit: 'auto' },
    triggers: [],
  };
}

export function createScene(title = 'Untitled Scene'): Scene {
  return { id: createId('scene'), title, slides: [createSlide()] };
}

/** A new project: one scene containing one blank slide. */
export function createEmptyProject(title = 'Untitled Project'): Project {
  return {
    formatVersion: FORMAT_VERSION,
    id: createId('project'),
    title,
    stage: { ...DEFAULT_STAGE },
    theme: { colors: { ...DEFAULT_THEME.colors }, fonts: { ...DEFAULT_THEME.fonts } },
    scenes: [createScene()],
    masters: [],
    variables: [],
    assets: {},
  };
}

// ------------------------------------------------------------------- objects

/** Where an object sits. Anything left out takes the default. */
export type FrameInput = Partial<Frame>;

const DEFAULT_FRAME: Frame = { x: 0, y: 0, width: 200, height: 120, rotation: 0 };

/** The look a new shape or button starts with: filled with the theme's first accent, no outline. */
export function defaultAppearance(): Appearance {
  return {
    fill: { kind: 'solid', color: { theme: 'accent1' } },
    stroke: null,
    shadow: null,
    opacity: 1,
  };
}

/** Rich text holding plain paragraphs, one per line of `text`. */
export function plainRichText(text: string): RichText {
  if (text === '') return emptyRichText();
  return {
    type: 'doc',
    content: text.split('\n').map((line) => ({
      type: 'paragraph',
      content: line === '' ? [] : [{ type: 'text', text: line }],
    })),
  };
}

function objectBase(name: string, frame: FrameInput) {
  return {
    id: createId('obj'),
    name,
    frame: { ...DEFAULT_FRAME, ...frame },
    timing: { start: 0, duration: 'untilEnd' as const },
    locked: false,
    hiddenInEditor: false,
    initialState: 'normal',
    states: [normalState()],
    a11y: { altText: '', visibleToAssistiveTech: true },
    buttonSet: null,
  };
}

export function createShapeObject(
  geometry: ShapeGeometry,
  frame: FrameInput = {},
  name = 'Shape',
): ShapeObject {
  const isLine = geometry.kind === 'line' || geometry.kind === 'arrow';
  const appearance = defaultAppearance();
  if (isLine) {
    // A line has nothing to fill; it is its outline.
    appearance.fill = { kind: 'none' };
    appearance.stroke = { color: { theme: 'text' }, width: 2, dash: 'solid' };
  }
  return {
    ...objectBase(name, isLine ? { height: 0, ...frame } : frame),
    type: 'shape',
    props: { geometry, appearance, text: null },
  };
}

export function createImageObject(
  asset: AssetHash,
  frame: FrameInput = {},
  name = 'Picture',
): ImageObject {
  return { ...objectBase(name, frame), type: 'image', props: { asset, crop: null, opacity: 1 } };
}

export function createButtonObject(
  label = 'Button',
  frame: FrameInput = {},
  name = 'Button',
): ButtonObject {
  return {
    ...objectBase(name, { width: 160, height: 48, ...frame }),
    type: 'button',
    props: { appearance: defaultAppearance(), cornerRadius: 6, text: plainRichText(label) },
  };
}

export function createTextObject(text = '', frame: FrameInput = {}, name = 'Text Box'): TextObject {
  return {
    ...objectBase(name, frame),
    type: 'text',
    props: { text: plainRichText(text), autofit: 'none', padding: 8 },
  };
}

/**
 * A group around existing objects. Children keep their stage-unit frames; the
 * group's frame is the box that contains them.
 */
export function createGroupObject(children: SceneObject[], name = 'Group'): GroupObject {
  const left = Math.min(...children.map((child) => child.frame.x));
  const top = Math.min(...children.map((child) => child.frame.y));
  const right = Math.max(...children.map((child) => child.frame.x + child.frame.width));
  const bottom = Math.max(...children.map((child) => child.frame.y + child.frame.height));
  const frame: Frame =
    children.length === 0
      ? { ...DEFAULT_FRAME, width: 0, height: 0 }
      : { x: left, y: top, width: right - left, height: bottom - top, rotation: 0 };
  return { ...objectBase(name, frame), type: 'group', children };
}
