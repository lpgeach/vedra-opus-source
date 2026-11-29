import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { Versions } from './versions';

/** Version history (docs/briefs/B42-version-history.md). */

function setup(keep = 20) {
  const dir = mkdtempSync(join(tmpdir(), 'vedraopus-versions-'));
  const file = join(dir, 'course.vedraopus');
  let clock = Date.parse('2026-11-29T10:00:00.000Z');
  const versions = new Versions(join(dir, 'versions'), keep, () => new Date(clock));
  /** Save the file with this content, a minute after the last save. */
  const save = async (content: string, projectId = 'project_abc') => {
    writeFileSync(file, content);
    clock += 60_000;
    await versions.keep(projectId, file);
  };
  return { versions, save };
}

describe('Versions', () => {
  it('keeps a copy at each save, newest first, with when it was saved and its size', async () => {
    const { versions, save } = setup();
    await save('one');
    await save('second');
    const list = await versions.list('project_abc');
    expect(list.map((each) => each.savedAt)).toEqual([
      '2026-11-29T10:02:00.000Z',
      '2026-11-29T10:01:00.000Z',
    ]);
    expect(list.map((each) => each.byteLength)).toEqual([6, 3]);
    const newest = await versions.pathOf('project_abc', list[0]!.id);
    expect(readFileSync(newest!, 'utf8')).toBe('second');
  });

  it('keeps only the newest, deleting the oldest first', async () => {
    const { versions, save } = setup(3);
    for (const content of ['1', '2', '3', '4', '5']) await save(content);
    const list = await versions.list('project_abc');
    expect(list).toHaveLength(3);
    const contents = await Promise.all(
      list.map(async (each) =>
        readFileSync((await versions.pathOf('project_abc', each.id))!, 'utf8'),
      ),
    );
    expect(contents).toEqual(['5', '4', '3']);
  });

  it('keeps each project apart, and refuses names that are not its versions', async () => {
    const { versions, save } = setup();
    await save('a', 'project_one');
    await save('b', 'project_two');
    expect(await versions.list('project_one')).toHaveLength(1);
    expect(await versions.list('project_none')).toEqual([]);
    const [one] = await versions.list('project_one');
    expect(await versions.pathOf('project_two', one!.id)).toBeNull();
    expect(await versions.pathOf('project_one', '../project_two/x.vedraopus')).toBeNull();
    expect(await versions.list('../escape')).toEqual([]);
  });
});
