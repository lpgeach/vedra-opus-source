import { randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, join, resolve, sep } from 'node:path';
import { publishWeb, PublishCancelled } from '@eloquent/publish';
import type { Project } from '@eloquent/model';
import { assetPath } from './project/paths';

/** A folder name for a course: lower-case letters, digits and dashes. */
export function courseFolderName(title: string): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return slug || 'course';
}

/**
 * Where the built player lives: next to the app's compiled code when packaged
 * (and after `npm run build`), or in the player package when running from the
 * repository in development.
 */
export function findPlayerDir(candidates: readonly string[]): string {
  const found = candidates.find((dir) => existsSync(join(dir, 'player.js')));
  if (!found) {
    throw new Error('The course player has not been built. Run "npm run build" and try again.');
  }
  return found;
}

export interface PublishToFolderOptions {
  project: Project;
  workspaceDir: string;
  /** The folder the author chose; the course goes in a folder of its own inside it. */
  parentFolder: string;
  title: string;
  playerDir: string;
  signal?: { readonly aborted: boolean };
  onProgress?: (done: number, total: number) => void;
}

export type PublishToFolderResult =
  { status: 'done'; folder: string; files: number } | { status: 'cancelled' };

/**
 * Publish into `<parentFolder>/<course name>`. The course is built in a hidden
 * staging folder next to it and moved into place only when complete, so a
 * failed or cancelled publish leaves nothing behind and an earlier publish of
 * the same course is replaced whole. A folder that is not an earlier publish is
 * never touched.
 */
export async function publishToFolder(
  options: PublishToFolderOptions,
): Promise<PublishToFolderResult> {
  const { project, workspaceDir, parentFolder, title, playerDir } = options;
  const target = join(parentFolder, courseFolderName(title));
  const staging = join(parentFolder, `.eloquent-publish-${randomBytes(6).toString('hex')}`);

  if (existsSync(target)) {
    const entries = await readdir(target);
    if (entries.length > 0 && !existsSync(join(target, 'content', 'data.js'))) {
      throw new Error(
        `"${target}" already exists and is not a published course. Choose another folder.`,
      );
    }
  }

  await mkdir(staging, { recursive: true });
  try {
    const [js, css] = await Promise.all([
      readFile(join(playerDir, 'player.js'), 'utf8'),
      readFile(join(playerDir, 'player.css'), 'utf8'),
    ]);
    const report = await publishWeb(project, {
      title,
      player: { js, css },
      readAsset: (hash, meta) => readFile(assetPath(workspaceDir, hash, meta.ext)),
      write: async (path, data) => {
        const file = resolve(staging, path);
        if (!file.startsWith(resolve(staging) + sep))
          throw new Error(`Unsafe output path "${path}"`);
        await mkdir(dirname(file), { recursive: true });
        await writeFile(file, data);
      },
      ...(options.onProgress ? { onProgress: options.onProgress } : {}),
      ...(options.signal ? { signal: options.signal } : {}),
    });
    await rm(target, { recursive: true, force: true });
    await rename(staging, target);
    return { status: 'done', folder: target, files: report.files.length };
  } catch (error) {
    await rm(staging, { recursive: true, force: true });
    if (error instanceof PublishCancelled) return { status: 'cancelled' };
    throw error;
  }
}
