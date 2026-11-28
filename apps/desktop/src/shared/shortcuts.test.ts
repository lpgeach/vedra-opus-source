import { describe, expect, it } from 'vitest';
import { ariaKeys, canonicalKeys, SHORTCUT_GROUPS, showKeys } from './shortcuts';

describe('keyboard shortcuts (B34)', () => {
  it('are shown as each computer writes them', () => {
    expect(showKeys('CmdOrCtrl+Shift+S', true)).toBe('⇧⌘S');
    expect(showKeys('CmdOrCtrl+Shift+S', false)).toBe('Ctrl+Shift+S');
    expect(showKeys('Shift+Cmd+Z', true)).toBe('⇧⌘Z');
    expect(showKeys('Ctrl+Y', false)).toBe('Ctrl+Y');
    expect(showKeys('F10', true)).toBe('F10');
    expect(showKeys('Shift+Left', false)).toBe('Shift+←');
    expect(showKeys('Delete', true)).toBe('⌦');
    expect(showKeys('Backspace', true)).toBe('⌫');
    expect(showKeys('C', false)).toBe('C');
  });

  it('are written one way whatever the order or names', () => {
    expect(canonicalKeys('Shift+Cmd+Z', true)).toBe(canonicalKeys('CmdOrCtrl+Shift+Z', true));
    expect(canonicalKeys('CommandOrControl+x', false)).toBe('Ctrl+X');
  });

  it('are given to screen readers in their own names', () => {
    expect(ariaKeys('CmdOrCtrl+X', true)).toBe('Meta+X');
    expect(ariaKeys('CmdOrCtrl+X', false)).toBe('Control+X');
    expect(ariaKeys('Shift+F10', false)).toBe('Shift+F10');
    expect(ariaKeys('Up', false)).toBe('ArrowUp');
  });

  it('name each job once, and each has a key on at least one computer', () => {
    const labels = new Set<string>();
    for (const group of SHORTCUT_GROUPS) {
      for (const entry of group.entries) {
        const key = `${group.title}: ${entry.label}`;
        expect(labels.has(key)).toBe(false);
        labels.add(key);
        const anywhere = (['mac', 'windows', 'linux'] as const).flatMap((each) => entry.keys(each));
        expect(anywhere.length).toBeGreaterThan(0);
      }
    }
  });

  it('give screen readers the command key first', () => {
    expect(ariaKeys('CmdOrCtrl+Shift+G', true)).toBe('Meta+Shift+G');
    expect(ariaKeys('CmdOrCtrl+Shift+G', false)).toBe('Control+Shift+G');
  });
});
