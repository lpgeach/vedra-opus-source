import type { AssetHash, Project } from './schema';

/**
 * Which of the project's media the course uses (B52: a tester could not remove an image they had
 * deleted from the slide). A medium is referred to by its hash wherever it is used (a picture, a
 * background, a sound, a marker's media, the player's logo and so on), so it is in use when its
 * hash appears anywhere in the project but its own record.
 *
 * Fonts are always in use: a course uses an imported font by its family's name, not its hash
 * (skills/project-specific.md #192), so they are never offered for removal here.
 */
export function assetsInUse(project: Project): Set<AssetHash> {
  const { assets, ...rest } = project;
  const text = JSON.stringify(rest);
  const used = new Set<AssetHash>();
  for (const [hash, meta] of Object.entries(assets)) {
    if (meta.kind === 'font' || text.includes(hash)) used.add(hash);
  }
  return used;
}

/** The project's media that nothing uses, in the order they were added. */
export function unusedAssets(project: Project): AssetHash[] {
  const used = assetsInUse(project);
  return Object.keys(project.assets).filter((hash) => !used.has(hash));
}
