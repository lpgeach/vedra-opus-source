/**
 * The fonts to offer (B46): the theme's, a few that come with Windows and macOS alike, the
 * project's imported ones (B47), and the ones installed on this computer. Installed fonts are
 * read through Chromium's Local Font Access, which the editor (and only the editor) may use; a
 * computer that refuses gives none, and the rest still works.
 */
import { useEffect, useState } from 'react';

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
