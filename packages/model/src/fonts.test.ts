import { describe, expect, it } from 'vitest';
import { createEmptyProject } from './factory';
import { fontFaceCss, fontFamilyOf, importedFonts } from './fonts';

describe('imported fonts (B47)', () => {
  it('are named after their file', () => {
    expect(fontFamilyOf({ fileName: 'Lobster-Regular.ttf' })).toBe('Lobster-Regular');
    expect(fontFamilyOf({ fileName: 'My "Best" Font.woff2' })).toBe('My Best Font');
    expect(fontFamilyOf({ fileName: '.otf' })).toBe('Imported font');
  });

  it('are the font assets only, by name', () => {
    const project = createEmptyProject();
    const base = { mimeType: 'x', byteLength: 1 };
    const assets = {
      b: { ...base, kind: 'font' as const, fileName: 'Zebra.otf', ext: 'otf' },
      a: { ...base, kind: 'font' as const, fileName: 'Apple.woff2', ext: 'woff2' },
      c: { ...base, kind: 'image' as const, fileName: 'Cat.png', ext: 'png' },
    };
    expect(importedFonts({ ...project, assets })).toEqual([
      { hash: 'a', ext: 'woff2', family: 'Apple' },
      { hash: 'b', ext: 'otf', family: 'Zebra' },
    ]);
  });

  it('are declared with @font-face at the address given', () => {
    const css = fontFaceCss(
      [{ hash: 'h1', ext: 'ttf', family: 'Lobster' }],
      (hash, ext) => `assets/${hash}.${ext}`,
    );
    expect(css).toBe(
      '@font-face { font-family: "Lobster"; src: url("assets/h1.ttf"); font-display: block; }',
    );
  });
});
