import { createEmptyProject, DEFAULT_THEME, presetOf } from '@vedraopus/model';
import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, fromPage, parseSettings, settingsSchema } from './settings';

describe('parseSettings', () => {
  it('returns the defaults for anything that is not a settings object', () => {
    for (const raw of [undefined, null, 'nonsense', 42, []]) {
      expect(parseSettings(raw)).toEqual(DEFAULT_SETTINGS);
    }
  });

  it('round-trips valid settings unchanged', () => {
    const settings = {
      theme: 'dark',
      layout: {
        left: { size: 301, collapsed: true },
        right: { size: 412, collapsed: false },
        bottom: { size: 150, collapsed: true },
        leftTab: 'media',
        bottomTab: 'notes',
        // Since B17.
        rightSplit: 333,
        ribbonCollapsed: true,
      },
      view: {
        rulers: true,
        grid: true,
        guides: false,
        snap: false,
        gridSize: 40,
        guideX: [120, 780],
        guideY: [200],
        // Since B2.
        offSlide: 'dim',
      },
      // Since P8.3.
      playerPresets: [presetOf(createEmptyProject().player, 'Mine')],
      // Since B46.
      themePresets: [{ name: 'House', theme: DEFAULT_THEME }],
      // Since P11.5.
      keepCrashReports: true,
      // Since P11.4 part B.
      updates: { automatic: true, channel: 'beta' },
      // Since B59.
      reporter: { name: 'Sam', email: 'sam@example.com' },
    };
    expect(parseSettings(JSON.parse(JSON.stringify(settings)))).toEqual(settings);
  });

  it('checks no updates automatically, on Stable, for an older settings file or damaged values', () => {
    expect(parseSettings({ theme: 'dark' }).updates).toEqual({
      automatic: false,
      channel: 'stable',
    });
    expect(parseSettings({ updates: { automatic: 'yes', channel: 'nightly' } }).updates).toEqual({
      automatic: false,
      channel: 'stable',
    });
    expect(parseSettings({ updates: { automatic: true, channel: 'beta' } }).updates).toEqual({
      automatic: true,
      channel: 'beta',
    });
  });

  it('keeps no crash reports for a settings file from before they could be kept, or a damaged value', () => {
    expect(parseSettings({ theme: 'dark' }).keepCrashReports).toBe(false);
    expect(parseSettings({ keepCrashReports: 'yes' }).keepCrashReports).toBe(false);
    expect(parseSettings({ keepCrashReports: true }).keepCrashReports).toBe(true);
  });

  it('keeps the view settings it can use and defaults the rest', () => {
    const parsed = parseSettings({
      view: { grid: true, gridSize: 0, guideX: [100, 100, 300], guideY: 'no', snap: 'yes' },
    });
    expect(parsed.view.grid).toBe(true);
    expect(parsed.view.gridSize).toBe(DEFAULT_SETTINGS.view.gridSize);
    expect(parsed.view.guideX).toEqual([100, 100, 300]);
    expect(parsed.view.guideY).toEqual([]);
    expect(parsed.view.snap).toBe(DEFAULT_SETTINGS.view.snap);
    expect(parsed.view.rulers).toBe(DEFAULT_SETTINGS.view.rulers);
    expect(parsed.view.guides).toBe(DEFAULT_SETTINGS.view.guides);
  });

  it('dims objects past the slide for a settings file from before B2, or a damaged value', () => {
    expect(DEFAULT_SETTINGS.view.offSlide).toBe('dim');
    expect(parseSettings({ view: { grid: true } }).view.offSlide).toBe('dim');
    expect(parseSettings({ view: { offSlide: 'blur' } }).view.offSlide).toBe('dim');
    expect(parseSettings({ view: { offSlide: 'hide' } }).view.offSlide).toBe('hide');
    expect(parseSettings({ view: { offSlide: 'show' } }).view.offSlide).toBe('show');
  });

  it('gives the lower right panel its default height, and the ribbon its commands, for a settings file from before B17 or a damaged value', () => {
    const before = { left: { size: 333, collapsed: false }, leftTab: 'media' };
    expect(parseSettings({ layout: before }).layout).toMatchObject({
      leftTab: 'media',
      rightSplit: 260,
      ribbonCollapsed: false,
    });
    expect(parseSettings({ layout: { ...before, ribbonCollapsed: 'yes' } }).layout).toMatchObject({
      ribbonCollapsed: false,
    });
    expect(parseSettings({ layout: { ...before, rightSplit: 'tall' } }).layout.rightSplit).toBe(
      260,
    );
    expect(parseSettings({ layout: { ...before, rightSplit: 400 } }).layout.rightSplit).toBe(400);
  });

  it('replaces only the parts it cannot use', () => {
    const parsed = parseSettings({
      theme: 'sepia',
      layout: {
        left: { size: 333, collapsed: false },
        right: { size: 'wide', collapsed: false },
        bottomTab: 'states',
      },
    });
    expect(parsed.theme).toBe('system');
    expect(parsed.layout.left).toEqual({ size: 333, collapsed: false });
    expect(parsed.layout.right).toEqual(DEFAULT_SETTINGS.layout.right);
    expect(parsed.layout.bottom).toEqual(DEFAULT_SETTINGS.layout.bottom);
    expect(parsed.layout.leftTab).toBe('slides');
    expect(parsed.layout.bottomTab).toBe('states');
  });

  it('never hands out the shared defaults object for a caller to mutate', () => {
    const parsed = parseSettings(null);
    expect(parsed).not.toBe(DEFAULT_SETTINGS);
    expect(parsed.layout.left).not.toBe(DEFAULT_SETTINGS.layout.left);
    expect(parsed.view).not.toBe(DEFAULT_SETTINGS.view);
    expect(parsed.view.guideX).not.toBe(DEFAULT_SETTINGS.view.guideX);
  });

  it('keeps player presets, dropping only a damaged one (P8.3)', () => {
    const good = presetOf(createEmptyProject().player, 'House style');
    const parsed = parseSettings({ ...DEFAULT_SETTINGS, playerPresets: [good, { name: 7 }] });
    expect(parsed.playerPresets).toEqual([good]);
    expect(settingsSchema.safeParse(parsed).success).toBe(true);
    expect(
      parseSettings({ ...DEFAULT_SETTINGS, playerPresets: 'all of them' }).playerPresets,
    ).toEqual([]);
    // Settings written before P8.3 have none.
    const { playerPresets: _none, ...older } = DEFAULT_SETTINGS;
    expect(parseSettings(older).playerPresets).toEqual([]);
  });

  it('keeps saved themes, dropping only a damaged one (B46)', () => {
    const good = {
      name: 'House',
      theme: { ...DEFAULT_THEME, fonts: { heading: 'Georgia', body: 'Verdana' } },
    };
    const badColour = {
      name: 'Bad',
      theme: { ...DEFAULT_THEME, colors: { ...DEFAULT_THEME.colors, text: 'blue' } },
    };
    const parsed = parseSettings({
      ...DEFAULT_SETTINGS,
      themePresets: [good, badColour, { name: '' }],
    });
    expect(parsed.themePresets).toEqual([good]);
    expect(settingsSchema.safeParse(parsed).success).toBe(true);
    expect(parseSettings({ ...DEFAULT_SETTINGS, themePresets: 7 }).themePresets).toEqual([]);
    // Settings written before B46 have none.
    const { themePresets: _none, ...older } = DEFAULT_SETTINGS;
    expect(parseSettings(older).themePresets).toEqual([]);
  });

  it('always produces something the strict IPC schema accepts', () => {
    for (const raw of [null, {}, { layout: 7 }, { theme: 'dark', layout: { left: null } }]) {
      expect(settingsSchema.safeParse(parseSettings(raw)).success).toBe(true);
    }
  });
});

describe('fromPage (B20)', () => {
  it('saves what the page arranged, but keeps main’s updates and crash reports', () => {
    const current = {
      ...DEFAULT_SETTINGS,
      keepCrashReports: true,
      updates: { automatic: true, channel: 'beta' as const },
    };
    // The page's copy was loaded before the author changed those in the Help menu.
    const page = { ...DEFAULT_SETTINGS, theme: 'dark' as const };
    const saved = fromPage(current, page);
    expect(saved.theme).toBe('dark');
    expect(saved.keepCrashReports).toBe(true);
    expect(saved.updates).toEqual({ automatic: true, channel: 'beta' });
  });

  it('keeps the name and email main saved with a report (B59)', () => {
    const current = { ...DEFAULT_SETTINGS, reporter: { name: 'Sam', email: 'sam@example.com' } };
    expect(fromPage(current, DEFAULT_SETTINGS).reporter).toEqual(current.reporter);
    expect(parseSettings({ theme: 'dark' }).reporter).toEqual({ name: '', email: '' });
    expect(parseSettings({ reporter: { name: 7 } }).reporter).toEqual({ name: '', email: '' });
    expect(parseSettings({ reporter: current.reporter }).reporter).toEqual(current.reporter);
  });
});
