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
    };
    expect(parseSettings(JSON.parse(JSON.stringify(settings)))).toEqual(settings);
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
  });

  it('always produces something the strict IPC schema accepts', () => {
    for (const raw of [null, {}, { layout: 7 }, { theme: 'dark', layout: { left: null } }]) {
      expect(settingsSchema.safeParse(parseSettings(raw)).success).toBe(true);
    }
  });
});
