import { createId } from './ids';
import type { PlayerLabels, PlayerLook, PlayerPreset, PlayerSettings } from './schema';

/** How a new course's player looks (P8.3): as courses looked before it. */
export function defaultLook(): PlayerLook {
  return {
    scheme: 'dark',
    accent: '#2f6fed',
    font: 'system',
    controlsAt: 'bottom',
    menuSide: 'left',
  };
}

export function defaultLabels(): PlayerLabels {
  return { language: 'en', words: {} };
}

const copy = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

/** A preset of the player's look (P8.3): never the course's own content. */
export function presetOf(player: PlayerSettings, name: string): PlayerPreset {
  return {
    id: createId('preset'),
    name,
    look: copy(player.look),
    labels: copy(player.labels),
    title: player.title,
    controls: copy(player.controls),
    menu: { show: player.menu.show, navigation: player.menu.navigation },
  };
}

/**
 * The settings `project.setPlayer` needs to give a course a preset: its look,
 * words, controls and menu settings. Menu entries, tabs and the logo are the
 * course's and are left as they are.
 */
export function withPreset(
  player: PlayerSettings,
  preset: PlayerPreset,
): Pick<PlayerSettings, 'look' | 'labels' | 'title' | 'controls' | 'menu'> {
  return {
    look: copy(preset.look),
    labels: copy(preset.labels),
    title: preset.title,
    controls: copy(preset.controls),
    menu: { ...player.menu, show: preset.menu.show, navigation: preset.menu.navigation },
  };
}

/** Relative luminance of a `#rrggbb` colour (WCAG 2). */
function luminance(hex: string): number {
  const channel = (offset: number) => {
    const value = parseInt(hex.slice(offset, offset + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

/**
 * The text colour on `accent` (`#rrggbb`): white when it reaches WCAG AA's
 * 4.5:1 there, else whichever of black and white has more contrast.
 */
export function textOnAccent(accent: string): '#000000' | '#ffffff' {
  const l = luminance(accent);
  // Contrast with white is 1.05 / (l + 0.05); with black, (l + 0.05) / 0.05.
  const white = 1.05 / (l + 0.05);
  const black = (l + 0.05) / 0.05;
  return white >= 4.5 || white >= black ? '#ffffff' : '#000000';
}
