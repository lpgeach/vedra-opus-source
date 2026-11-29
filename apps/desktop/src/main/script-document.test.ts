import { parseXml } from '@vedraopus/model';
import { describe, expect, it } from 'vitest';
import { scriptDocumentXml } from './script-document';

/** The script as a Word document (docs/briefs/B41-script-data-review.md, part A). */
describe('scriptDocumentXml', () => {
  it('is well-formed, with a row a slide and its words escaped', () => {
    const xml = scriptDocumentXml('Fire & Safety', [
      {
        number: 1,
        title: 'Exits <here>',
        scene: 'Start',
        onScreen: ['A & B', 'C'],
        notes: 'one\ntwo',
      },
      { number: 2, title: '', scene: 'Start', onScreen: [], notes: '' },
    ]);
    expect(() => parseXml(xml)).not.toThrow();
    expect(xml).toContain('Fire &amp; Safety');
    expect(xml).toContain('1. Exits &lt;here&gt;');
    expect(xml).toContain('2. Untitled slide');
    // The header row, then a row a slide.
    expect(xml.match(/<w:tr>/g)).toHaveLength(3);
    expect(xml).toContain('>one<');
    expect(xml).toContain('>two<');
  });
});
