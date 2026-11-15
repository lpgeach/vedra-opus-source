import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, parseSettings, settingsSchema } from './settings';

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
      },
      view: {
        rulers: true,
        grid: true,
        guides: false,
        snap: false,
        gridSize: 40,
        guideX: [120, 780],
        guideY: [200],
      },
    };
    expect(parseSettings(JSON.parse(JSON.stringify(settings)))).toEqual(settings);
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

  it('always produces something the strict IPC schema accepts', () => {
    for (const raw of [null, {}, { layout: 7 }, { theme: 'dark', layout: { left: null } }]) {
      expect(settingsSchema.safeParse(parseSettings(raw)).success).toBe(true);
    }
  });
});
