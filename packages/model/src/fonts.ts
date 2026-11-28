import type { AssetMeta, Project } from './schema';

/**
 * Fonts the author imported (B47): asset files of kind `font`. Each is used under a family
 * name made from its file name ("Lobster-Regular.ttf" is "Lobster-Regular"), so the saved
 * format needs nothing new, and a course refers to it like any other font: by name.
 */
export interface ImportedFont {
  hash: string;
  ext: string;
  family: string;
}

/** The family name an imported font file is used under. */
export function fontFamilyOf(meta: Pick<AssetMeta, 'fileName'>): string {
  const name = meta.fileName
    .replace(/\.[^.]+$/, '')
    // Quotes and backslashes would break the name where it is written in CSS.
    .replace(/["'\\]/g, '')
    .trim();
  return name || 'Imported font';
}

/** The project's imported fonts, by family name. */
export function importedFonts(project: Pick<Project, 'assets'>): ImportedFont[] {
  return Object.entries(project.assets)
    .filter(([, meta]) => meta.kind === 'font')
    .map(([hash, meta]) => ({ hash, ext: meta.ext, family: fontFamilyOf(meta) }))
    .sort((a, b) => a.family.localeCompare(b.family));
}

/** `@font-face` rules for the imported fonts, each file at the address `url` gives. */
export function fontFaceCss(
  fonts: readonly ImportedFont[],
  url: (hash: string, ext: string) => string,
): string {
  return fonts
    .map(
      (font) =>
        `@font-face { font-family: "${font.family}"; src: url("${url(font.hash, font.ext).replace(/["\\]/g, '')}"); font-display: block; }`,
    )
    .join('\n');
}
