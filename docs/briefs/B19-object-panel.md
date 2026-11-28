# B19: the Object panel, organised

**Planned for alpha 8 as "settings that summarise themselves"; Luke, 2026-11-28:** "i want the object panel formatted and looking better and organised better it looks poor".

## What was wrong

A bare "button selected" at the top; every field's name on its own line above a full-width box (X, Y, W and H took six rows); opacity a slider with no number; nothing folded; 600 to 750 pixels of scrolling for most objects.

## What

- **The head** names the selected object and its kind ("SaxaVord, Shetland button · Button"); for several, "2 objects selected", as before.
- **Find a setting** filters the panel to the sections that have what is typed (their titles, field names and words); while searching, every match is open.
- **Every section folds** (all 18 kinds: Position and size, Accessibility, Appearance, Text box, Button, Image, Video, Audio and the rest), its title in small capitals with an arrow. Folded, it shows one line of what is set: written for Position and size ("64, 180 · 300 × 60", and the rotation when not 0) and Accessibility ("Alt text: …", "No alt text", "Decorative"); made from the section's fields for the others. Which sections are folded is remembered on this computer (browser storage), not in the project.
- **Fields sit beside their names**, two short numbers to a row; long text keeps its name above it.
- **Accessibility of the panel:** each section's button is named "_title_ section" ("Button section", apart from Insert → Button); the folded line is its description; the arrow is drawn by CSS with empty alternative text, so it is neither read nor part of the heading's text.

## How

- `components/FormatSection.tsx` (`FormatSection`, `SettingFilter`, `FormatSubject`); the sections in `FormatPanel` and `VideoProperties` were converted, one for one.
- The styles are under `.format-panel` only: the same field classes in dialogs are unchanged.

**Found while checking:**

- The arrow became part of each button's name ("▾Position and size"), and then, as a character, part of each heading's text ("▾Dial"); a test that read the heading failed and left the project unsaved, so closing waited on the save prompt. It is now CSS with empty alternative text.
- A section titled "Button" was a second button named "Button", beside Insert → Button: hence "… section".
- Slide Properties shares the panel's container class and had lost its margins; restored in the makeover.

## Not in this package

- Units and value readouts beside every slider (opacity's number) and degree signs: next, with the help pictures.

## Done when

- [x] The head names the object; a section folds to its summary, said as its description, stays folded for the next object; Find a setting shows only matching sections, opened (e2e `object-panel.spec.ts`).
