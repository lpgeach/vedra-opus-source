/**
 * Application settings: how the author has arranged the editor, and the
 * theme. They belong to the installation, not to a project, so they live in
 * `settings.json` in the user-data folder and never in a `.eloquent` file.
 */
import { z } from 'zod';

export const PANELS = ['left', 'right', 'bottom'] as const;
export type PanelName = (typeof PANELS)[number];

export const LEFT_TABS = ['slides', 'media'] as const;
export type LeftTab = (typeof LEFT_TABS)[number];

export const BOTTOM_TABS = ['timeline', 'states', 'notes'] as const;
export type BottomTab = (typeof BOTTOM_TABS)[number];

export const THEMES = ['system', 'light', 'dark'] as const;
export type ThemeChoice = (typeof THEMES)[number];

export interface PanelState {
  /** Width (side panels) or height (bottom panel) in CSS pixels when expanded. */
  size: number;
  collapsed: boolean;
}

export interface Settings {
  theme: ThemeChoice;
  layout: Record<PanelName, PanelState> & { leftTab: LeftTab; bottomTab: BottomTab };
}

export const DEFAULT_SETTINGS: Settings = {
  theme: 'system',
  layout: {
    left: { size: 220, collapsed: false },
    right: { size: 280, collapsed: false },
    bottom: { size: 220, collapsed: false },
    leftTab: 'slides',
    bottomTab: 'timeline',
  },
};

const panel = z.object({ size: z.number().int().min(0).max(10_000), collapsed: z.boolean() });

/** Exact shape, for values crossing IPC: anything else is a bug and is rejected. */
export const settingsSchema: z.ZodType<Settings> = z.object({
  theme: z.enum(THEMES),
  layout: z.object({
    left: panel,
    right: panel,
    bottom: panel,
    leftTab: z.enum(LEFT_TABS),
    bottomTab: z.enum(BOTTOM_TABS),
  }),
});

const defaults = DEFAULT_SETTINGS.layout;
const lenientSchema = z.object({
  theme: z.enum(THEMES).catch(DEFAULT_SETTINGS.theme),
  layout: z
    .object({
      left: panel.catch(defaults.left),
      right: panel.catch(defaults.right),
      bottom: panel.catch(defaults.bottom),
      leftTab: z.enum(LEFT_TABS).catch(defaults.leftTab),
      bottomTab: z.enum(BOTTOM_TABS).catch(defaults.bottomTab),
    })
    .catch(defaults),
});

/**
 * Read settings from whatever was on disk. A settings file may be missing,
 * hand-edited, damaged, or written by another version, and none of that should
 * stop the app starting: each part that cannot be used falls back to its
 * default on its own, so one bad value does not throw the rest away.
 */
export function parseSettings(raw: unknown): Settings {
  const result = lenientSchema.safeParse(raw);
  return result.success ? result.data : structuredDefaults();
}

function structuredDefaults(): Settings {
  const { left, right, bottom, leftTab, bottomTab } = defaults;
  return {
    theme: DEFAULT_SETTINGS.theme,
    layout: { left: { ...left }, right: { ...right }, bottom: { ...bottom }, leftTab, bottomTab },
  };
}
