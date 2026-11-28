/**
 * The fonts to offer (B46): the theme's, a few that come with Windows and macOS alike, the
 * project's imported ones (B47), and the ones installed on this computer. Installed fonts are
 * read through Chromium's Local Font Access, which the editor (and only the editor) may use; a
 * computer that refuses gives none, and the rest still works.
 */
import { importedFonts } from '@vedraopus/model';
import type { Project } from '@vedraopus/model';
import { useEffect, useState } from 'react';
import { assetUrl } from './project-store';
import type { SessionInfo } from '../shared/ipc';

/** Fonts that come with both Windows and macOS. Linux has look-alikes for most. */
export const COMMON_FONTS = [
  'Inter',
  'Arial',
  'Verdana',
  'Tahoma',
  'Trebuchet MS',
  'Georgia',
  'Times New Roman',
  'Courier New',
] as const;

interface LocalFontData {
  family: string;
}
type QueryLocalFonts = () => Promise<LocalFontData[]>;

let installed: Promise<string[]> | null = null;
const listeners = new Set<(fonts: string[]) => void>();
let known: string[] = [];

/** Ask once for the fonts installed here, sorted, each family once. */
export function loadInstalledFonts(): Promise<string[]> {
  if (installed) return installed;
  const query = (window as unknown as { queryLocalFonts?: QueryLocalFonts }).queryLocalFonts;
  installed = (query ? query.call(window) : Promise.resolve([]))
    .then((fonts) =>
      [...new Set(fonts.map((font) => font.family))].sort((a, b) => a.localeCompare(b)),
    )
    .catch(() => [])
    .then((families) => {
      known = families;
      for (const listener of listeners) listener(families);
      return families;
    });
  return installed;
}

/** The installed fonts, once asked for; empty until then. */
export function useInstalledFonts(): string[] {
  const [fonts, setFonts] = useState(known);
  useEffect(() => {
    listeners.add(setFonts);
    return () => {
      listeners.delete(setFonts);
    };
  }, []);
  return fonts;
}

/** What to tell the author about a font learners may not have. */
export const INSTALLED_FONT_NOTE =
  'A font that is only on this computer shows in the published course only where learners have it too. Import the font to send it with the course.';

/**
 * Load the project's imported fonts into the editor (B47), so text set in them is drawn in them
 * on the stage, in thumbnails and in the font lists; removed again when the project changes.
 */
export function useImportedFonts(project: Pick<Project, 'assets'>, session: SessionInfo): void {
  const key = importedFonts(project)
    .map((font) => `${font.hash}:${font.family}`)
    .join('|');
  useEffect(() => {
    const faces = importedFonts(project).map(
      (font) => new FontFace(font.family, `url("${assetUrl(session, font.hash)}")`),
    );
    for (const face of faces) {
      document.fonts.add(face);
      // A file that is not a font the browser can read stays listed, drawn in the fallback.
      face.load().catch(() => undefined);
    }
    return () => {
      for (const face of faces) document.fonts.delete(face);
    };
    // The fonts, not the whole project, decide when to load them again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, session.workspaceId]);
}

/** What to remind the author of when importing a font (B47). */
export const FONT_LICENCE_NOTE =
  'Import only fonts whose licence lets you embed them: a published course carries the font file with it, so learners receive a copy. Many free fonts allow this (the SIL Open Font License does); some bought fonts need a web or app licence.';
