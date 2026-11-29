# B48: a liquid-glass ribbon

**Luke, 2026-11-29:** "now i want the ribbon to have more of a liquid glass look", then, after the mock-up, "i like it keep going all the icons and text can have the same glass like etched treatment", and "slightly more clear separations between the sections in the ribbon like slide and media".

## What

- **A soft colour wash** behind the window's top (three faint radial gradients, light and dark versions), so the glass has something to show through. The title bar is clear over it.
- **The ribbon as a glass bar:** inset from the window's edges, rounded (16px), a translucent white (or dark) gradient with `backdrop-filter: blur(28px) saturate(170%)`, a bright top edge and a soft shadow.
- **Inside it:**
  - The tabs are pills; the chosen one is brighter glass in the accent colour.
  - The Overview / Slide View / Master View switch is a glass pill.
  - Buttons light up as glass on hover; the collapsed ribbon's drop-down is glass.
  - **Groups** (Slide, Media, Text…) are divided by an etched groove (a darker line with a light edge beside it) and have a little more room either side.
  - **Group names** are turned on their side (−90°, read bottom to top) at the start of each group, wrapping to two short lines when longer than the ribbon is tall ("Interactive Objects"). Luke: "have the label for each one rotated -90 degrees and to the left of each start of each section".
- **Etched text and icons** on the ribbon and the title bar: a one-pixel light highlight under text (`--etch-text`) and icons (`--etch-icon`). The browser's own button style removes text shadows, so buttons take theirs from the bar. Coloured buttons (Donate, primary buttons) keep crisp text.
- **Less transparency:** when the computer asks for it (`prefers-reduced-transparency`), the wash goes and the glass turns solid.

All of it is CSS (`index.css`, the tokens in `:root` and the B48 block at the end). Nothing in the saved project changes.

## Not in this package

- Glass on the side panels, dialogs or menus. Done only if Luke asks after seeing the ribbon.
- macOS's native window vibrancy: the effect is drawn by the page, the same on every system.

## Done when

- [x] The ribbon is blurred glass with etched text and icons over the wash, and solid with no wash when less transparency is asked for (e2e `glass.spec.ts`).
