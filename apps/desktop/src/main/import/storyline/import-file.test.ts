import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { importStorylineFile } from './import-file';
import { StorylineError } from './package';
import { writeTestStory } from './test-story';

const folders: string[] = [];
const scratch = () => {
  const dir = mkdtempSync(join(tmpdir(), 'vo-storyline-'));
  folders.push(dir);
  return dir;
};
afterEach(() => {
  for (const dir of folders.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe('importing a .story file', () => {
  it('stores its pictures in the workspace and gives a valid project', async () => {
    const dir = scratch();
    const file = join(dir, 'course.story');
    await writeTestStory(file);
    const workspace = join(dir, 'workspace');
    const { project, report } = await importStorylineFile(file, workspace, 'course');
    const assets = Object.values(project.assets);
    expect(assets).toHaveLength(1);
    expect(assets[0]).toMatchObject({ kind: 'image', ext: 'png', width: 1, height: 1 });
    expect(project.scenes[0]!.slides).toHaveLength(2);
    expect(report.map((item) => item.what)).toEqual([
      '“Volume slider” (a slider) is not imported yet',
    ]);
  });

  it('refuses a file that is not a course, saying so', async () => {
    const dir = scratch();
    const file = join(dir, 'not-a-course.story');
    writeFileSync(file, 'hello');
    await expect(importStorylineFile(file, join(dir, 'workspace'), 'x')).rejects.toBeInstanceOf(
      StorylineError,
    );
  });
});
