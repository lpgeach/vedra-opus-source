# B54: bullet and number colours

**A tester, 2026-12-01:** "No way to format bullet points. Can't change the color of the bullet points or numbered list." Luke: implement the suggestions (alpha 10).

## What

- **Home → Paragraph → Bullet colour** (a dot over a colour bar, beside the list buttons) colours the bullets or numbers of the list the text is in, or of every list when a whole box is selected. It is dimmed until the text is in a list. The words keep their own colour.
- **Clear formatting** gives the bullets the text's colour again, as it does the words.
- A list inside a coloured list takes its colour unless it has its own.

## How

- The list keeps it as `markerColor` (a colour, or a theme colour), on `bulletList` or `orderedList`: the text editor's extensions (`textExtensions.ts`) and the renderer (`render/src/text.ts`) agree on it.
- It is drawn as the CSS custom property `--vo-marker-color` on the list, which one rule reads: `.vo-rich-text li::marker { color: var(--vo-marker-color) }`, in the editor's `index.css` and the player's `player.css`. Unset, the property is invalid and the marker keeps the text's colour.
- **No change to the project format:** rich text's attributes are the text editor's and the renderer's (the model keeps the tree's shape only). An older app opening the file draws the bullets in the text's colour.
- Found on the way: the stage turned every style name into React's camel case, so a custom property never reached the page (pitfall #196).

## Done when

- [x] The renderer writes the colour, a theme colour too, and nothing without one (`render.test.ts`).
- [x] A list's bullets are red while editing, on the stage and in Preview, the words not; Clear formatting takes it away (`text-edit.spec.ts`).
