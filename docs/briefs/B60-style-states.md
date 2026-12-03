# B60: styles with states

**A tester, 2026-12-01** (the rest of the suggestion B56 and B57 answered): "Set up how a type of object looks (fill, border, text, and its states such as normal, hover, pressed and disabled) as a named style … Changing the style updates every object that uses it." **Luke, 2026-12-03:** "impliment that one last peice from that feeback before building alpha 10".

B57 linked an object's normal look to its style; its states stayed its own ("changes to one of its states are the state's"). Now a style keeps them too.

## What

- **A style's states:** a shape's or button's style keeps how it looks in the built-in states that change with the learner: **Hover**, **Down**, **Selected**, **Visited** and **Disabled**. For each, what that state changes of the fill, line, shadow and opacity (its appearance overrides). A state's size, text or picture is not a look, so not the style's.
- **Saved** with the look: Save as Style… and Update from Selection take the selected object's state looks (`lookOf`). An object whose states change nothing of its look gives a style without states, exactly as before.
- **Given to the objects following it** (`styledStates`): applying the style, resetting to it, updating it (`style.update`), and a new object starting in its kind's default style. A state the object lacks is added (named as usual: "Hover"); one it has takes the style's fill, line, shadow and opacity and keeps its name and anything else it changes. States the style lacks are left alone.
- **Changed by hand:** a state the style has, edited (from the Format panel while the state is edited, or the States panel) or removed on one object, is that object's own (`own` holds the state's id): the style no longer changes it, and the style shows **+ changes**. Reset Selection to Style gives it back. A state the style does not have marks nothing, as in B57.
- **Not changed:** the Format Painter copies the normal look only, as before. The player and the engine are untouched: the states are the object's own, as always.
- The style's button names its states in its tooltip ("Primary, with Hover and Down").

## Format 51

- `styleLookSchema.states`: an optional `z.partialRecord` from the state (`STYLE_STATES`) to a partial appearance.
- `lookParts` gains the five states' ids.
- Migration 50 → 51 changes nothing (no style has states); legacy fixture `v50-two-slides`.

## Done when

- [x] Saved, given (adding or keeping a state's other changes), updated in one undo step, kept as own when changed or removed by hand, reset, shapes too, and files of format 50 (`style-states.test.ts`).
- [x] A button's Hover saved in a style, given to a second button, then changed on the first and the style updated from it: the second's Hover follows (`named-styles.spec.ts`).
