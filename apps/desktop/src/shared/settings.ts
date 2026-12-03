/**
 * Application settings: how the author has arranged the editor, and the
 * theme. They belong to the installation, not to a project, so they live in
 * `settings.json` in the user-data folder and never in a `.vedraopus` file.
 */
import { playerPresetSchema, themeSchema } from '@vedraopus/model';
import type { PlayerPreset, Theme } from '@vedraopus/model';
import { z } from 'zod';

export const PANELS = ['left', 'right', 'bottom'] as const;
export type PanelName = (typeof PANELS)[number];

export const LEFT_TABS = ['slides', 'media'] as const;
export type LeftTab = (typeof LEFT_TABS)[number];

export const BOTTOM_TABS = ['timeline', 'states', 'notes', 'captions', 'comments'] as const;
export type BottomTab = (typeof BOTTOM_TABS)[number];

export const THEMES = ['system', 'light', 'dark'] as const;
export type ThemeChoice = (typeof THEMES)[number];

export interface PanelState {
  /** Width (side panels) or height (bottom panel) in CSS pixels when expanded. */
  size: number;
  collapsed: boolean;
}

/**
 * What the editor shows of objects past the slide's edges (B2): all of them, as
 * the course will not; dimmed to half (the default); or hidden, as in the course.
 */
export const OFF_SLIDE = ['show', 'dim', 'hide'] as const;
export type OffSlide = (typeof OFF_SLIDE)[number];

/**
 * How the stage is drawn: what is on, and where the author put guides. These
 * belong to the installation rather than to one project, so guides are the
 * same in every project (asked and decided in P2.2).
 */
export interface ViewSettings {
  rulers: boolean;
  grid: boolean;
  guides: boolean;
  snap: boolean;
  /** Distance between grid lines, in stage units. */
  gridSize: number;
  /** Vertical guides, by stage x. */
  guideX: number[];
  /** Horizontal guides, by stage y. */
  guideY: number[];
  /** Objects past the slide's edges: shown, dimmed or hidden (B2). */
  offSlide: OffSlide;
}

export interface Settings {
  theme: ThemeChoice;
  layout: Record<PanelName, PanelState> & {
    leftTab: LeftTab;
    bottomTab: BottomTab;
    /**
     * Height of the lower of the right side's two panels (Slide Layers, Slide Properties), in
     * CSS pixels; the upper one (Triggers, Format, Check) has the rest (B17).
     */
    rightSplit: number;
    /** The ribbon shows only its tab row until a tab is clicked (B17). */
    ribbonCollapsed: boolean;
  };
  view: ViewSettings;
  /** Saved looks for the course player (P8.3), for any project on this machine. */
  playerPresets: PlayerPreset[];
  /** Themes the author saved (B46): colours and fonts, for any project on this machine. */
  themePresets: ThemePresetSetting[];
  /** Keep crash reports on this machine (P11.5): off until the author asks; never uploaded. */
  keepCrashReports: boolean;
  /** Updates (P11.4): checked only when asked, or automatically once the author turns it on. */
  updates: { automatic: boolean; channel: UpdateChannel };
  /**
   * The name and email the author last sent a crash or error report with (B59), offered in the
   * next one. Kept on this computer; sent only in a report the author sends.
   */
  reporter: { name: string; email: string };
}

/** A saved theme (B46): its name and the colours and fonts it sets. */
export interface ThemePresetSetting {
  name: string;
  theme: Theme;
}

const themePresetSchema = z.strictObject({ name: z.string().min(1).max(60), theme: themeSchema });

export const UPDATE_CHANNELS = ['stable', 'beta'] as const;
export type UpdateChannel = (typeof UPDATE_CHANNELS)[number];

export const DEFAULT_SETTINGS: Settings = {
  theme: 'system',
  layout: {
    left: { size: 220, collapsed: false },
    right: { size: 280, collapsed: false },
    bottom: { size: 220, collapsed: false },
    leftTab: 'slides',
    bottomTab: 'timeline',
    rightSplit: 260,
    ribbonCollapsed: false,
  },
  view: {
    rulers: false,
    grid: false,
    guides: true,
    snap: true,
    gridSize: 20,
    guideX: [],
    guideY: [],
    // Dimmed unless the author chooses otherwise (Luke, 2026-11-23).
    offSlide: 'dim',
  },
  playerPresets: [],
  themePresets: [],
  keepCrashReports: false,
  updates: { automatic: false, channel: 'stable' },
  reporter: { name: '', email: '' },
};

const reporter = z.object({ name: z.string().max(100), email: z.string().max(200) });
const panel = z.object({ size: z.number().int().min(0).max(10_000), collapsed: z.boolean() });
const guides = z.array(z.number().finite().min(0).max(100_000));

/** Exact shape, for values crossing IPC: anything else is a bug and is rejected. */
export const settingsSchema: z.ZodType<Settings> = z.object({
  theme: z.enum(THEMES),
  layout: z.object({
    left: panel,
    right: panel,
    bottom: panel,
    leftTab: z.enum(LEFT_TABS),
    bottomTab: z.enum(BOTTOM_TABS),
    rightSplit: z.number().int().min(0).max(10_000),
    ribbonCollapsed: z.boolean(),
  }),
  view: z.object({
    rulers: z.boolean(),
    grid: z.boolean(),
    guides: z.boolean(),
    snap: z.boolean(),
    gridSize: z.number().int().min(1).max(1000),
    guideX: guides,
    guideY: guides,
    offSlide: z.enum(OFF_SLIDE),
  }),
  playerPresets: z.array(playerPresetSchema).max(50),
  themePresets: z.array(themePresetSchema).max(50),
  keepCrashReports: z.boolean(),
  updates: z.object({ automatic: z.boolean(), channel: z.enum(UPDATE_CHANNELS) }),
  reporter,
});

const defaults = DEFAULT_SETTINGS.layout;
const viewDefaults = DEFAULT_SETTINGS.view;
const lenientView = z.object({
  rulers: z.boolean().catch(viewDefaults.rulers),
  grid: z.boolean().catch(viewDefaults.grid),
  guides: z.boolean().catch(viewDefaults.guides),
  snap: z.boolean().catch(viewDefaults.snap),
  gridSize: z.number().int().min(1).max(1000).catch(viewDefaults.gridSize),
  guideX: guides.catch(viewDefaults.guideX),
  guideY: guides.catch(viewDefaults.guideY),
  offSlide: z.enum(OFF_SLIDE).catch(viewDefaults.offSlide),
});
const lenientSchema = z.object({
  theme: z.enum(THEMES).catch(DEFAULT_SETTINGS.theme),
  layout: z
    .object({
      left: panel.catch(defaults.left),
      right: panel.catch(defaults.right),
      bottom: panel.catch(defaults.bottom),
      leftTab: z.enum(LEFT_TABS).catch(defaults.leftTab),
      bottomTab: z.enum(BOTTOM_TABS).catch(defaults.bottomTab),
      // Settings from before B17 have none.
      rightSplit: z.number().int().min(0).max(10_000).catch(defaults.rightSplit),
      ribbonCollapsed: z.boolean().catch(defaults.ribbonCollapsed),
    })
    .catch(defaults),
  view: lenientView.catch(viewDefaults),
  // Each preset on its own: a damaged one is dropped, and the others kept.
  playerPresets: z
    .array(z.unknown())
    .catch([])
    .transform((list) =>
      list.flatMap((each) => {
        const preset = playerPresetSchema.safeParse(each);
        return preset.success ? [preset.data] : [];
      }),
    )
    .catch([]),
  // The same for saved themes (B46); settings from before them have none.
  themePresets: z
    .array(z.unknown())
    .catch([])
    .transform((list) =>
      list.flatMap((each) => {
        const preset = themePresetSchema.safeParse(each);
        return preset.success ? [preset.data] : [];
      }),
    )
    .catch([]),
  keepCrashReports: z.boolean().catch(DEFAULT_SETTINGS.keepCrashReports),
  updates: z
    .object({
      automatic: z.boolean().catch(false),
      channel: z.enum(UPDATE_CHANNELS).catch('stable'),
    })
    .catch({ ...DEFAULT_SETTINGS.updates }),
  // Settings from before B59 have none.
  reporter: reporter.catch({ ...DEFAULT_SETTINGS.reporter }),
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
  const { left, right, bottom, leftTab, bottomTab, rightSplit, ribbonCollapsed } = defaults;
  const { guideX, guideY } = viewDefaults;
  return {
    theme: DEFAULT_SETTINGS.theme,
    layout: {
      left: { ...left },
      right: { ...right },
      bottom: { ...bottom },
      leftTab,
      bottomTab,
      rightSplit,
      ribbonCollapsed,
    },
    view: { ...viewDefaults, guideX: [...guideX], guideY: [...guideY] },
    playerPresets: [],
    themePresets: [],
    keepCrashReports: DEFAULT_SETTINGS.keepCrashReports,
    updates: { ...DEFAULT_SETTINGS.updates },
    reporter: { ...DEFAULT_SETTINGS.reporter },
  };
}

/**
 * Settings the page sends to be saved, with main's own kept (B20). The page holds a copy of
 * every setting and writes the whole copy back when the author arranges the editor; updates and
 * crash reports are changed in main (the Help menu, the Settings window, a report sent), so the
 * page's copy of those may be out of date and must not undo them.
 */
export function fromPage(current: Settings, next: Settings): Settings {
  return {
    ...next,
    updates: current.updates,
    keepCrashReports: current.keepCrashReports,
    reporter: current.reporter,
  };
}
