# B56: named theme colours

**A tester, 2026-12-01:** "Let users name and assign theme colors … A designer thinks in roles like 'Primary Button,' 'Button Hover' or 'Heading Text,' not 'Accent 3' … each named color is automatically the default for certain kinds of objects or states. Then new objects get the right colors without being styled by hand." Luke: implement the suggestions (alpha 10).

## What

- **Design → Colours** (the Theme dialog): each theme colour has a name field beside it, empty by default (the colour is then called by its slot: "Accent 1"). The name shows wherever colours are chosen ("Theme: Primary button" in every colour list of the Format panel).
- **New objects** (in the same dialog): the theme colour new **shapes** and **buttons** are filled with, and the one **buttons, pointed at** take (a Hover state on each new button). "As now" leaves the app's defaults (Accent 1; no Hover). They are theme references, so changing the colour changes them.
- A default style for the kind (B39) comes after these, as the more particular choice.
- Saved themes keep the names and uses.

The other half of the suggestion, styles that update everywhere, is B57.

## How

- **Format 48:** the theme's optional `names` (slot → name, 1–40 characters) and `uses` (`shape`, `button`, `buttonHover` → slot), as `z.partialRecord`s (an enum-keyed `z.record` needs every key in Zod 4). Migration 47 → 48 changes nothing; legacy fixture `v47-two-slides`.
- `project.updateTheme` takes `names` and `uses` (each replacing the last; an empty one removes it).
- The model's `themeColorName`, `themeSlotLabel` and `withThemeUses`; `stage.insert` applies the uses, then the default style.

## Done when

- [x] Names and uses are kept, checked and undone; new shapes and buttons take theme references and a Hover state (`theme-colors.test.ts`).
- [x] Named in the dialog, a colour shows its name in the Format panel, and a new button starts in it with its Hover state; a shape without a use as before (`format-theme.spec.ts`).
