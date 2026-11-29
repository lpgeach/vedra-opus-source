import type { SceneObject } from '@vedraopus/model';

/** What kind of object it is, in words: the Object panel's titles (B19) and the timeline's tags (B22). */
export const OBJECT_KINDS: Partial<Record<SceneObject['type'], string>> = {
  text: 'Text box',
  shape: 'Shape',
  image: 'Picture',
  video: 'Video',
  audio: 'Sound',
  button: 'Button',
  group: 'Group',
  table: 'Table',
  graphic: 'Graphic',
  choice: 'Choice',
  slider: 'Slider',
  dial: 'Dial',
  textEntry: 'Text entry',
  dropdown: 'Drop-down',
  hotspot: 'Hotspot',
  marker: 'Marker',
  web: 'Web object',
  panorama: '360° image',
  zoomRegion: 'Zoom region',
};
