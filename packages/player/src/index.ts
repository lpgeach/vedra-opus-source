/**
 * @eloquent/player — browser view over the engine plus the player frame.
 * This is the code that ships inside every published course and runs preview.
 *
 * May import model, engine and render. See docs/briefs/P3.2-player.md.
 * Built by `npm run build -w @eloquent/player` into one script and one
 * stylesheet (`dist/player.js`, `dist/player.css`); the script defines
 * `window.EloquentPlayer`.
 */
export { mountPlayer } from './player';
export type { Player, PlayerInput, PlayerOptions } from './player';
