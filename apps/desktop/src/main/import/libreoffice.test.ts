import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import {
  drawDecks,
  findLibreOffice,
  LibreOfficeError,
  libreOfficeVendorFolder,
} from './libreoffice';

/** Finding and starting the bundled LibreOffice (docs/briefs/P11.1-pptx-import.md, part D). */

const temp = mkdtempSync(join(tmpdir(), 'vo-libreoffice-test-'));
afterAll(() => rmSync(temp, { recursive: true, force: true }));

function folderWith(name: string, ...program: string[]): string {
  const folder = join(temp, name);
  mkdirSync(join(folder, ...program.slice(0, -1)), { recursive: true });
  writeFileSync(join(folder, ...program), '');
  return folder;
}

describe('finding LibreOffice', () => {
  it('takes the first folder that holds it, as Windows, Linux or macOS lay it out', () => {
    const windows = folderWith('win', 'program', 'soffice.com');
    const linux = folderWith('linux', 'program', 'soffice');
    const mac = folderWith('mac', 'LibreOffice.app', 'Contents', 'MacOS', 'soffice');
    expect(findLibreOffice([undefined, join(temp, 'none'), windows, linux])).toBe(
      join(windows, 'program', 'soffice.com'),
    );
    expect(findLibreOffice([linux])).toBe(join(linux, 'program', 'soffice'));
    expect(findLibreOffice([mac])).toBe(
      join(mac, 'LibreOffice.app', 'Contents', 'MacOS', 'soffice'),
    );
    expect(findLibreOffice([join(temp, 'none'), undefined])).toBeNull();
  });

  it('looks in the repository’s vendor folder for this system', () => {
    const os = { linux: 'linux', win32: 'win', darwin: 'mac' }[process.platform as string];
    expect(libreOfficeVendorFolder('/repo')).toBe(
      join('/repo', 'vendor', 'libreoffice', `${os}-${process.arch}`),
    );
  });

  it('says so when the program cannot be started', async () => {
    await expect(
      drawDecks(join(temp, 'missing', 'soffice'), [], temp, join(temp, 'profile')),
    ).rejects.toThrow(LibreOfficeError);
  });
});
