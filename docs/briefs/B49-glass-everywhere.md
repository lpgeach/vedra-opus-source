# B49: glass everywhere, and the ribbon's group names underneath

**Luke, 2026-11-29**, with a picture of a word processor's ribbon: "all of the other UI elements in the app now need to follow the same glass effect please needs to be a global design. as for the ribbon titles on the left side i dont like it lets go back to the bottom but we need to make it more obvious each section … no more than two lines of icons and title underneath".

## What

### Glass across the window

The B48 look (frosted glass over the colour wash, bright top edge, soft shadow, etched text) carries to every surface, not only the ribbon:

- **The panels** (Slides and Media on the left, Object / Slide / Course on the right, the Timeline at the bottom), and their collapsed rails, are glass cards with rounded corners, floating over the wash with a small gap between them (the splitters are the gaps, showing their line only when hovered).
- **The stage's toolbar** and **the status bar** sit on the glass with no solid strip.
- **Menus and pop-ups** (drop-downs, right-click menus, galleries, the File panel) are near-opaque glass with the bright edge and soft shadow.
- **Dialogs** are glass over a blurred, dimmed window.
- Inputs, lists and the slide itself stay solid: things to read and type in need a steady background.

How it is drawn (pitfall #184): a panel's glass is a `::before` layer behind it (`z-index: -1`, in `.app`'s stacking context), never a `backdrop-filter` on the panel, which would carry its fixed menus away. Dialogs blur through their full-window backdrop, which is already the frame for anything fixed. Menus get a near-opaque glass colour and no blur. When the computer asks for less transparency, all of it turns solid, as the ribbon does.

### The ribbon

- **Group names go back underneath** each group, centred, one line. B48's turned names are gone.
- **The groups are more clearly apart:** a full-height divider between groups and a little more room either side.
- **No more than two rows** of small commands in a group: the stacks of three (Cut / Copy / Format Painter, Duplicate Slide / Tab Order / layout, Arrange's six) lay out in two rows, filling across.
- A folded group is its button alone (its name is on the button).
- In a 1024-pixel window it folds what it must (pitfall #187).

Nothing in the saved project changes. All of it is CSS, apart from the folded group's name.

### Asked for while it was built (Luke, 2026-11-29 and 30)

- **Insert → Media** in a clearer order: Image, Shape, then pairs (Icons and Caption; Video and Audio; Record Audio and Text to Speech; Web Object and Import Media). Import Media has its own icon.
- **No names that look cut off:** the ribbon shows names without a trailing "…" (the full name stays the button's accessible name), uses shorter words ("Image", not "Picture"; "Find" for Find and Replace…), and never wraps a name onto two lines.
- **A lone command is large:** a command left alone in a column (Format Painter, Find, Save as Style, Bottom Panel…) is drawn large, its name under its icon. A choice of three (Off the Slide, Theme) is three large buttons side by side.
- **Every tab a pill** with the ribbon tabs' spacing; the chosen tab plainly marked.
- **More contrast in light mode:** a deeper blue-grey behind the glass, a stronger wash, and the chosen tab solid white with an accent ring.
- **The right panel's tabs:** Object, **Triggers** (was Slide) and **Accessibility** (was Course). All of accessibility is in the last: **This slide** (alt text, Tab order, headings) then **Whole course** (the check), with no boxes or folds inside.
- **Triggers take the panel's width:** each trigger's tools sit on the line above its words, the first's on its heading's line.
- **The left ruler's numbers** sit wholly inside it.
- **The stage's surround** is a solid colour of its own inside the glass, so objects past the slide can be hidden or dimmed against it.
- **Tests and a small screen:** the CI machines' screens are 1024 pixels wide, where this ribbon folds groups. Tests of other features lay the page out at the app's usual 1440 × 900 there (`e2e/launch.ts`); the ribbon's own tests use the real window.

## Not in this package

- macOS's native window vibrancy.
- Changing what any command does, or the order of groups.

## Done when

- [x] The panels, the status bar, menus and dialogs are glass, and solid when less transparency is asked for (e2e `glass.spec.ts`).
- [x] Group names are under their groups; no stack has more than two rows or a lone command; no "…" shown (e2e `glass.spec.ts`).
- [x] At 1024 pixels the ribbon stays inside the window and a folded group's commands work (e2e `ribbon-tabs.spec.ts`). Home no longer fits whole at 1024 with this layout: Paragraph, Fit, Styles and Arrange fold.
- [x] The renamed tabs, the Accessibility tab and the ruler (e2e `right-panels`, `slide-accessibility`, `tab-order`, `stage`).
