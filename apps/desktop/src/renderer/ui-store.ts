/**
 * How the author has arranged the editor: panel sizes, collapsed panels,
 * active panel tabs and the theme. Loaded from main once at start-up and
 * written back whenever a change is finished (see docs/briefs/P2.1).
 */
import { useSyncExternalStore } from 'react';
import type { PlayerPreset } from '@vedraopus/model';
import { DEFAULT_SETTINGS } from '../shared/settings';
import type {
  BottomTab,
  LeftTab,
  PanelName,
  Settings,
  ThemeChoice,
  ViewSettings,
  ThemePresetSetting,
} from '../shared/settings';

let settings: Settings = DEFAULT_SETTINGS;
const listeners = new Set<() => void>();

function set(next: Settings): void {
  settings = next;
  // The stylesheet picks its colours from this; see the top of index.css.
  document.documentElement.dataset['theme'] = next.theme;
  for (const listener of listeners) listener();
}

function setLayout(changes: Partial<Settings['layout']>): void {
  set({ ...settings, layout: { ...settings.layout, ...changes } });
}

function setViewState(changes: Partial<ViewSettings>): void {
  set({ ...settings, view: { ...settings.view, ...changes } });
}

/** Guides are kept in order and without duplicates, so drawing and lookup are simple. */
function tidyGuides(lines: readonly number[]): number[] {
  return [...new Set(lines)].sort((a, b) => a - b);
}

/** The settings main owns (`fromPage`), from main's copy; the rest stays the page's. */
function takeMainsOwn(saved: Settings): void {
  set({
    ...settings,
    updates: saved.updates,
    keepCrashReports: saved.keepCrashReports,
    reporter: saved.reporter,
  });
}

function persist(): void {
  void window.vedraopus.settings.save(settings);
}

/** Fetch the stored settings. Call once, before the first render. */
export async function loadSettings(): Promise<void> {
  set(await window.vedraopus.settings.load());
}

export const ui = {
  /**
   * Set a panel's size while it is being dragged. Nothing is written to disk
   * until `commitLayout`, so a drag is one write, not hundreds.
   */
  resizePanel(panel: PanelName, size: number): void {
    if (settings.layout[panel].size === size) return;
    setLayout({ [panel]: { ...settings.layout[panel], size } });
  },

  commitLayout: persist,

  /** Show the ribbon's commands, or only its tab row (B17). */
  setRibbonCollapsed(ribbonCollapsed: boolean): void {
    if (settings.layout.ribbonCollapsed === ribbonCollapsed) return;
    setLayout({ ribbonCollapsed });
    persist();
  },

  /** Set the height of the lower right panel while its divider is dragged (B17). */
  resizeRightSplit(rightSplit: number): void {
    if (settings.layout.rightSplit === rightSplit) return;
    setLayout({ rightSplit });
  },

  setCollapsed(panel: PanelName, collapsed: boolean): void {
    if (settings.layout[panel].collapsed === collapsed) return;
    setLayout({ [panel]: { ...settings.layout[panel], collapsed } });
    persist();
  },

  togglePanel(panel: PanelName): void {
    ui.setCollapsed(panel, !settings.layout[panel].collapsed);
  },

  /** Show a tab of the left panel, opening the panel if it is collapsed. */
  showLeftTab(leftTab: LeftTab): void {
    setLayout({ leftTab, left: { ...settings.layout.left, collapsed: false } });
    persist();
  },

  showBottomTab(bottomTab: BottomTab): void {
    setLayout({ bottomTab, bottom: { ...settings.layout.bottom, collapsed: false } });
    persist();
  },

  resetLayout(): void {
    set({ ...settings, layout: DEFAULT_SETTINGS.layout });
    persist();
  },

  /** Keep a player preset (P8.3), replacing one of the same name. */
  savePlayerPreset(preset: PlayerPreset): void {
    const others = settings.playerPresets.filter((each) => each.name !== preset.name);
    set({ ...settings, playerPresets: [...others, preset].slice(-50) });
    persist();
  },

  /** Keep a theme (B46), replacing one of the same name. */
  saveThemePreset(preset: ThemePresetSetting): void {
    const others = settings.themePresets.filter((each) => each.name !== preset.name);
    set({ ...settings, themePresets: [...others, preset].slice(-50) });
    persist();
  },

  deleteThemePreset(name: string): void {
    set({ ...settings, themePresets: settings.themePresets.filter((each) => each.name !== name) });
    persist();
  },

  deletePlayerPreset(id: string): void {
    set({ ...settings, playerPresets: settings.playerPresets.filter((each) => each.id !== id) });
    persist();
  },

  setTheme(theme: ThemeChoice): void {
    set({ ...settings, theme });
    persist();
  },

  /** Updates, changed in main (B20); the page's copy takes what main saved. */
  async setUpdates(updates: Settings['updates']): Promise<void> {
    takeMainsOwn(await window.vedraopus.settings.setUpdates(updates));
  },

  /** Keep crash reports or not, changed in main (B20). */
  async setKeepCrashReports(keep: boolean): Promise<void> {
    takeMainsOwn(await window.vedraopus.settings.setKeepCrashReports(keep));
  },

  /** Read main's own settings again: the Help menu may have changed them (B20). */
  async refreshMainsOwn(): Promise<void> {
    takeMainsOwn(await window.vedraopus.settings.load());
  },

  /** Turn rulers, grid, guides or snapping on or off. */
  setView(changes: Partial<ViewSettings>): void {
    setViewState(changes);
    persist();
  },

  /**
   * Show a guide where it is being dragged to. Nothing is written to disk
   * until `commitView`, so one drag is one write, not hundreds.
   */
  previewGuideLine(axis: 'x' | 'y', lines: readonly number[]): void {
    const tidy = tidyGuides(lines);
    setViewState(axis === 'x' ? { guideX: tidy } : { guideY: tidy });
  },

  commitView: persist,
};

export function useSettings(): Settings {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => settings,
  );
}
