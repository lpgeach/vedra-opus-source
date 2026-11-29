# B39: named styles, and how new objects start

**Luke, 2026-11-29:** named styles in the project, from a selected object's look; a Styles gallery on the Home tab applies them; "Set as default" makes new objects start with one. Objects are not linked to their style: changing or deleting a style changes no object.

## What a style holds

The look the Format Painter copies (one definition, shared): a shape's or button's appearance (fill, line, shadow, opacity) and a button's corner radius; a picture's opacity; a text box's fitting and padding. A style saved from one kind applies to the kinds that share what it holds (a shape's style to buttons too).

## Format 45

- `styles`: `{ id, name, look }`, up to 200.
- `defaultStyles`: the style each kind of new object starts with: `shape`, `button`, `text`, `image`, each a style id or null.
- Commands `style.add`, `style.rename`, `style.remove` (a default naming it goes back to none), `style.setDefault`. Migration 44 → 45 adds none of either. Legacy fixture `v44-two-slides`.
- The look is captured and applied by model functions (`lookOf`, `changesForLook`), which the Format Painter now uses too.

## On the Home tab: Styles

- A row of the project's styles, each a small sample of its fill and its name. Choosing one applies it to the selected objects it fits (one undo step).
- **Save as Style…** names the selected object's look as a new style.
- Each style's menu: **Use for New Shapes** (or Buttons, Text Boxes, Pictures, by what it fits), **Rename…**, **Delete**. A style used for new objects is marked.
- New objects inserted (the Insert tab and the stage's own insert commands) start with their kind's default style. A pasted or duplicated object keeps the look it had.

## Found while building

- On a crowded Home tab the ribbon shows its groups' small commands as icons only (B17); Save as Style… had no icon and vanished. It has a + now, and keeps its name for screen readers.
- The "used for new objects" words were inside the style's button and joined its name; they are beside it now.

## Not in this package

- Linked styles (editing a style updating its objects).
- Text formatting (fonts, sizes, colours inside the words): the theme's fonts already set those.

## Done when

- [x] Format 45 migrates; styles and defaults are kept, renamed and removed with their defaults (unit `styles.test.ts`).
- [x] Saving a style, applying it to another object, and a new object starting with the default (e2e `named-styles.spec.ts`; the Format Painter's own tests pass on the shared code).
