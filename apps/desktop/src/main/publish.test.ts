import { createEmptyProject } from '@eloquent/model';
import type { Project } from '@eloquent/model';
import { existsSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { mkdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { courseFolderName, findPlayerDir, publishToFolder } from './publish';

const HASH = 'b'.repeat(64);
let root: string;
let workspace: string;
let out: string;
let player: string;

beforeEach(async () => {
  root = mkdtempSync(join(tmpdir(), 'eloquent-publish-test-'));
  workspace = join(root, 'ws');
  out = join(root, 'out');
  player = join(root, 'player');
  await mkdir(join(workspace, 'assets'), { recursive: true });
  await mkdir(out, { recursive: true });
  await mkdir(player, { recursive: true });
  writeFileSync(join(workspace, 'assets', `${HASH}.png`), Buffer.from([9, 8, 7]));
  writeFileSync(join(player, 'player.js'), 'JS');
  writeFileSync(join(player, 'player.css'), 'CSS');
});
afterEach(() => rm(root, { recursive: true, force: true }));

function project(): Project {
  const p = createEmptyProject('My Course!');
  p.assets[HASH] = {
    kind: 'image',
    fileName: 'a.png',
    ext: 'png',
    mimeType: 'image/png',
    byteLength: 3,
  };
  return p;
}
const run = (extra: Partial<Parameters<typeof publishToFolder>[0]> = {}) =>
  publishToFolder({
    project: project(),
    workspaceDir: workspace,
    parentFolder: out,
    title: 'My Course!',
    playerDir: player,
    ...extra,
  });

describe('publishToFolder', () => {
  it('names the course folder from the title', () => {
    expect(courseFolderName('My Course!')).toBe('my-course');
    expect(courseFolderName('  ../../Évil  ')).toBe('vil');
    expect(courseFolderName('???')).toBe('course');
  });

  it('writes the course into a folder of its own and leaves no staging folder', async () => {
    const result = await run();
    expect(result).toEqual({ status: 'done', folder: join(out, 'my-course'), files: 5 });
    expect(readdirSync(out)).toEqual(['my-course']);
    const folder = join(out, 'my-course');
    expect(readFileSync(join(folder, 'player', 'player.js'), 'utf8')).toBe('JS');
    expect([...readFileSync(join(folder, 'content', 'assets', `${HASH}.png`))]).toEqual([9, 8, 7]);
    expect(readFileSync(join(folder, 'index.html'), 'utf8')).toContain('<title>My Course!</title>');
  });

  it('replaces an earlier publish of the same course whole', async () => {
    await run();
    writeFileSync(join(out, 'my-course', 'stale.txt'), 'old');
    await run();
    expect(existsSync(join(out, 'my-course', 'stale.txt'))).toBe(false);
    expect(existsSync(join(out, 'my-course', 'index.html'))).toBe(true);
  });

  it('never touches a folder that is not an earlier publish', async () => {
    await mkdir(join(out, 'my-course'));
    writeFileSync(join(out, 'my-course', 'mine.txt'), 'keep');
    await expect(run()).rejects.toThrow(/not a published course/);
    expect(readFileSync(join(out, 'my-course', 'mine.txt'), 'utf8')).toBe('keep');
    expect(readdirSync(out)).toEqual(['my-course']);
  });

  it('leaves nothing behind when cancelled or when it fails', async () => {
    const signal = { aborted: true };
    expect(await run({ signal })).toEqual({ status: 'cancelled' });
    expect(readdirSync(out)).toEqual([]);

    await rm(join(workspace, 'assets', `${HASH}.png`));
    await expect(run()).rejects.toThrow();
    expect(readdirSync(out)).toEqual([]);
  });

  it('reports progress as files are written', async () => {
    const seen: number[] = [];
    await run({ onProgress: (done) => seen.push(done) });
    expect(seen).toEqual([1, 2, 3, 4, 5]);
  });

  it('finds the built player or says it is missing', () => {
    expect(findPlayerDir([join(root, 'nope'), player])).toBe(player);
    expect(() => findPlayerDir([join(root, 'nope')])).toThrow(/not been built/);
  });
});
