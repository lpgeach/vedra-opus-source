import { textOnAccent } from '@eloquent/model';
import type { Project } from '@eloquent/model';

/**
 * Give a player element the course's look (docs/briefs/P8.3-player-appearance.md):
 * the scheme, where the controls and menu go, the accent and its text colour,
 * the font, and the course's language. The stylesheet does the rest.
 */
export function applyLook(element: HTMLElement, project: Project): void {
  const { look, labels } = project.player;
  element.dataset['scheme'] = look.scheme;
  element.dataset['controls'] = look.controlsAt;
  element.dataset['menuSide'] = look.menuSide;
  element.style.setProperty('--elo-accent', look.accent);
  element.style.setProperty('--elo-accent-text', textOnAccent(look.accent));
  element.style.setProperty('--elo-font', fontStack(project));
  element.lang = labels.language;
}

/** The CSS font list for the frame: the theme's font first, if chosen, then the system's. */
export function fontStack(project: Project): string {
  const { font } = project.player.look;
  const system = 'system-ui, sans-serif';
  if (font === 'system') return system;
  const name = project.theme.fonts[font].replace(/["\\]/g, '');
  return `"${name}", ${system}`;
}
