import { describe, expect, it } from 'vitest';
import {
  assetsInUse,
  createEmptyProject,
  createHistory,
  createImageObject,
  createMarkerObject,
  unusedAssets,
} from './index';
import type { AssetMeta, Project } from './index';

/** Unused media and taking them out (B52: a tester could not remove an image they had deleted). */

const picture = 'a'.repeat(64);
const spare = 'b'.repeat(64);
const font = 'c'.repeat(64);
const sound = 'd'.repeat(64);

const meta = (kind: AssetMeta['kind'], fileName: string): AssetMeta => ({
  kind,
  fileName,
  ext: fileName.split('.').pop()!,
  mimeType: 'application/octet-stream',
  byteLength: 1,
});

function project(): Project {
  const p = createEmptyProject();
  p.assets = {
    [picture]: meta('image', 'picture.png'),
    [spare]: meta('image', 'spare.png'),
    [font]: meta('font', 'Outfit.woff2'),
    [sound]: meta('audio', 'tone.mp3'),
  };
  const slide = p.scenes[0]!.slides[0]!;
  slide.baseLayer.objects.push(createImageObject(picture));
  const marker = createMarkerObject();
  marker.props.audio = sound;
  slide.baseLayer.objects.push(marker);
  return p;
}

describe('unused media', () => {
  it('finds media nothing uses, wherever the others are used; fonts always count as used', () => {
    const p = project();
    expect([...assetsInUse(p)].sort()).toEqual([picture, font, sound].sort());
    expect(unusedAssets(p)).toEqual([spare]);
  });

  it('a picture deleted from its slide becomes unused', () => {
    const p = project();
    p.scenes[0]!.slides[0]!.baseLayer.objects.shift();
    expect(unusedAssets(p)).toEqual([picture, spare]);
  });

  it('removes an unused medium as one undoable step, and refuses one in use', () => {
    const history = createHistory(project());
    history.execute('asset.remove', { hash: spare });
    expect(spare in history.project.assets).toBe(false);
    history.undo();
    expect(spare in history.project.assets).toBe(true);

    expect(() => history.execute('asset.remove', { hash: picture })).toThrow(
      /picture\.png is used/,
    );
    expect(() => history.execute('asset.remove', { hash: font })).toThrow(/is used/);
    expect(() => history.execute('asset.remove', { hash: 'e'.repeat(64) })).toThrow(/No medium/);
    expect(Object.keys(history.project.assets)).toHaveLength(4);
  });
});
