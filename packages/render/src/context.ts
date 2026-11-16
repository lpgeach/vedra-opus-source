import type { AssetHash, AssetMeta, Color, Project, SlideMaster, Theme } from '@eloquent/model';

/** Everything a renderer needs to know about an object's surroundings. */
export interface RenderContext {
  theme: Theme;
  stage: { width: number; height: number };
  assets: Readonly<Record<AssetHash, AssetMeta>>;
  /** Masters and their layouts, so a slide can draw what it inherits. */
  masters: readonly SlideMaster[];
  /**
   * Where the browser can load an asset from. The editor, preview and a
   * published course each keep media somewhere different. Return undefined
   * for an asset that cannot be loaded; a placeholder is drawn instead.
   */
  assetUrl: (hash: AssetHash) => string | undefined;
  /**
   * Put in front of every element id the renderers create (gradients,
   * patterns). Give each rendering of a slide in the same page its own
   * prefix — the stage and a thumbnail, say — or their ids clash and a
   * hidden copy can blank the fills of a visible one.
   */
  idPrefix: string;
}

export interface RenderContextOptions {
  assetUrl: RenderContext['assetUrl'];
  idPrefix?: string;
}

export function createRenderContext(
  project: Pick<Project, 'theme' | 'stage' | 'assets'> & Partial<Pick<Project, 'masters'>>,
  options: RenderContextOptions,
): RenderContext {
  return {
    theme: project.theme,
    stage: project.stage,
    assets: project.assets,
    masters: project.masters ?? [],
    // The asset must be one the project knows; otherwise it is treated as missing.
    assetUrl: (hash) => (Object.hasOwn(project.assets, hash) ? options.assetUrl(hash) : undefined),
    idPrefix: (options.idPrefix ?? '').replace(/[^A-Za-z0-9_-]/g, '-'),
  };
}

/** A colour as CSS: literal colours pass through, theme references are looked up. */
export function resolveColor(color: Color, context: RenderContext): string {
  return typeof color === 'string' ? color : context.theme.colors[color.theme];
}
