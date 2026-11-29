/**
 * Version history (docs/briefs/B42-version-history.md): a copy of the project file at each save,
 * in the app's own folder, the newest `keep` per project. Nothing leaves the computer.
 */
import { copyFile, mkdir, readdir, rm, stat } from 'node:fs/promises';
import { join } from 'node:path';
import type { VersionInfo } from '../../shared/ipc';
import { FILE_EXTENSION } from './paths';

/** A project id as the model writes them, safe as a folder name. */
const PROJECT_ID = /^[a-z]+_[a-z0-9_]+$/;
/** A version's file name: the time it was saved, made safe for a file name. */
const VERSION_FILE = new RegExp(
  `^\\d{4}-\\d{2}-\\d{2}T\\d{2}-\\d{2}-\\d{2}-\\d{3}Z\\.${FILE_EXTENSION}$`,
);

const fileNameOf = (date: Date) => `${date.toISOString().replace(/[:.]/g, '-')}.${FILE_EXTENSION}`;
/** Back from a file name to the time: "2026-11-29T14-32-05-123Z" is "2026-11-29T14:32:05.123Z". */
const timeOf = (file: string) =>
  file
    .slice(0, -(FILE_EXTENSION.length + 1))
    .replace(/^(\d{4}-\d{2}-\d{2}T\d{2})-(\d{2})-(\d{2})-(\d{3})Z$/, '$1:$2:$3.$4Z');

export class Versions {
  constructor(
    private readonly root: string,
    private readonly keepCount = 20,
    private readonly now: () => Date = () => new Date(),
  ) {}

  private folder(projectId: string): string | null {
    return PROJECT_ID.test(projectId) ? join(this.root, projectId) : null;
  }

  /** Keep a copy of `file`, saved now, and delete the oldest beyond the newest `keepCount`. */
  async keep(projectId: string, file: string): Promise<void> {
    const folder = this.folder(projectId);
    if (!folder) return;
    await mkdir(folder, { recursive: true });
    let name = fileNameOf(this.now());
    // Two saves in the same millisecond: the second a moment later.
    for (let tries = 1; (await this.names(folder)).includes(name); tries++) {
      name = fileNameOf(new Date(this.now().getTime() + tries));
    }
    await copyFile(file, join(folder, name));
    const names = await this.names(folder);
    for (const old of names.slice(0, Math.max(0, names.length - this.keepCount))) {
      await rm(join(folder, old), { force: true });
    }
  }

  /** The project's versions, newest first. */
  async list(projectId: string): Promise<VersionInfo[]> {
    const folder = this.folder(projectId);
    if (!folder) return [];
    const names = await this.names(folder);
    const infos = await Promise.all(
      names.map(async (id) => ({
        id,
        savedAt: timeOf(id),
        byteLength: (await stat(join(folder, id))).size,
      })),
    );
    return infos.reverse();
  }

  /** Where a version is, if the project has it; null for anything else. */
  async pathOf(projectId: string, id: string): Promise<string | null> {
    const folder = this.folder(projectId);
    if (!folder || !VERSION_FILE.test(id)) return null;
    return (await this.names(folder)).includes(id) ? join(folder, id) : null;
  }

  /** Version file names in the folder, oldest first (their names sort by time). */
  private async names(folder: string): Promise<string[]> {
    try {
      return (await readdir(folder)).filter((name) => VERSION_FILE.test(name)).sort();
    } catch {
      return [];
    }
  }
}
