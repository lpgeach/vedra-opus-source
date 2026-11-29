import { describe, expect, it } from 'vitest';
import { mirrorsIn } from './mirrors.mjs';

describe('The Document Foundation’s mirror list (alpha 8)', () => {
  it('lists a file’s mirrors in their order, leaving out the publisher', () => {
    const meta4 = `<?xml version="1.0"?><metalink><publisher><url>https://download.documentfoundation.org</url></publisher>
      <file name="a.dmg"><hash type="sha-256">ab</hash>
      <url location="nl" priority="2">https://two.example/tdf/a.dmg</url>
      <url location="gb" priority="1">https://one.example/tdf/a.dmg</url>
      </file></metalink>`;
    expect(mirrorsIn(meta4)).toEqual([
      'https://one.example/tdf/a.dmg',
      'https://two.example/tdf/a.dmg',
    ]);
  });
});
