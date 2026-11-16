import { createId } from './ids';
import { FORMAT_VERSION } from './schema';
import type { Layer, ObjectState, Project, RichText, Scene, Slide, Theme } from './schema';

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
