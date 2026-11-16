import { createWriteStream, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { ZipFile } from 'yazl';

const fixture = join(import.meta.dirname, '../fixtures/projects/two-slides');

/** The two-slides fixture as an `.eloquent` file in `dir`, so the app can open it. */
export async function packTwoSlides(dir: string): Promise<string> {
  const target = join(dir, 'two-slides.eloquent');
  const zip = new ZipFile();
  zip.addFile(join(fixture, 'project.json'), 'project.json');
  for (const name of readdirSync(join(fixture, 'assets'))) {
    zip.addFile(join(fixture, 'assets', name), `assets/${name}`);
  }
  zip.end();
  await pipeline(zip.outputStream, createWriteStream(target));
  return target;
}
