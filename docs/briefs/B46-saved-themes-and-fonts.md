# B46: saved themes and a font list

**From feedback on the feedback site** (alpha 3, Windows 11, 2026-11-27): save theme font presets instead of setting them by hand each time, and have more fonts to choose from. **Luke, 2026-11-28:** "implement the feedback as far as we can without encountering licencing issues". Importing fonts is B47.

## What

- **Saved themes:** the Theme dialog (Design → Colours or Fonts) has **Saved themes**: name the dialog's colours and fonts and **Save Theme**; each saved one has **Delete**. Saved themes are kept in the app's settings (`themePresets`, like the player's saved looks), so every project on this computer has them, after a restart too. A saved theme with the name of another replaces it.
- **On the Design tab** they sit after the ready-made themes, named "… theme (saved)"; choosing one sets the course's colours and fonts, one undo step.
- **The Font list** (Home) is grouped: **Theme** (Theme Body, Theme Heading), **On Windows and Mac** (Inter, Arial, Verdana, Tahoma, Trebuchet MS, Georgia, Times New Roman, Courier New), and **On this computer only** (every font installed here, read the first time the list is opened). A font already in the text that none of these has stays first, so it is never lost from view.
- **The Theme dialog's font fields** suggest the same fonts as you type, and still take any name.
- **A note** says that a font only on this computer shows in the published course only where learners have it too, and to import it to send it with the course (B47).

## Licences

None arise. No font is bundled; the list only names fonts already installed here, and a course refers to them by name as it always has.

## How

- Installed fonts come from Chromium's Local Font Access (`window.queryLocalFonts`), which the permission handler now allows for the editor only (`local-fonts`); the preview and published courses get no such access. A computer that refuses gives no installed fonts and nothing else changes (`renderer/fonts.ts`).

## Done when

- [x] A theme saved in the dialog is on the Design tab, sets the fonts when chosen, is there in another project and after a restart, and is deleted from the dialog (e2e `themes-and-fonts.spec.ts`).
- [x] Saved themes are read back from settings, a damaged one dropped and older settings given none (unit `settings.test.ts`).
- [x] The Font list has its groups, lists this computer's fonts on a Mac, and sets the font chosen (e2e).
