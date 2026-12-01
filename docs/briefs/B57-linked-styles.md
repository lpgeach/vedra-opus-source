# B57: linked styles

**A tester, 2026-12-01:** "Add reusable styles … Define once … Apply anywhere … Update everywhere. Changing the style updates every object that uses it." Luke, 2026-12-01: linked, changing B39's "not linked" (2026-11-29). Alpha 10.

## What

- **Applying a style** (Home → Styles) gives the objects its look and makes them **follow** it. **Save as Style…** makes the object it came from follow the new style, and new objects that start with a default style follow it too.
- **Changing a following object by hand** (any panel, the Format Painter) keeps the parts changed as its **own**: its fill, line, shadow or opacity, a button's corners, a picture's opacity, a text box's fitting or padding. Changes to one of its states are the state's, not its own.
- **The style's menu:** **Update from Selection** makes the style the selected object's look and changes every object following it, all but their own parts, on every slide, master and layout, as one undo step. **Reset Selection to Style** gives the selection the style's look again, nothing its own. **Detach Selection** leaves its look and follows no style.
- **On the ribbon:** the selected object's style shows as chosen; "+ changes" beside it when it has parts of its own (said in the button's tooltip; hidden from screen readers so the button's name stays the style's).
- **Deleting a style** leaves its objects as they are, following none.

## How

- **Format 49:** an object's optional `style: { id, own }`, `own` from `lookParts`. Migration 48 → 49 changes nothing: B39 copied looks and kept no record of which style an object came from, so none follows one. Legacy fixture `v48-two-slides`.
- **Model:** `lookPartsChanged` (what a `props` change alters) and `styledChanges` (a look's `props`, but for own parts) in `styles.ts`. `object.update` takes `style` (null detaches; a style that does not exist is refused) and, on a following object, adds the parts a change alters to its own unless the change gives the style. `style.update` sets the look and restyles every following object. `style.remove` detaches. `object.add` drops a link to a style the course does not have (pasted from another course).

## Done when

- [x] Hand changes are kept as own, a style update changes the rest across the course in one undo step, state changes and the style's own changes mark nothing, Reset and Detach, deleted and missing styles (`linked-styles.test.ts`).
- [x] On the ribbon: a style saved and applied, a hand change shown as "+ changes", the style updated from another button changing this one's corners but not its opacity, Reset, Detach (`named-styles.spec.ts`).
