# B25: the Overview

**Plan:** "A legend for link types (next, on click, jump, unresolved), what a slide leads to and arrives from, Preview from here, a minimap, and a list view. With N10: a details panel with a larger picture, counts, layers, Open and Preview from here, and a mark on the first slide." Done when: "links, counts and the list view match the course (e2e)."

**Luke, 2026-11-29:** "keep going until all updates are done". Built without a mock-up.

## Links by type

From the model (`courseLinks`, `unresolvedLinks` in `links.ts`, unit-tested):

- **Next:** the slide's Next and Previous buttons, and moving on by itself. Not drawn as arrows: it is the course's own order.
- **On click:** a trigger that jumps when something is clicked. A solid arrow in the accent colour.
- **Jump:** any other trigger that jumps (a timeline, a key, a variable, "otherwise"). A dashed arrow.
- **Unresolved:** a jump with nowhere to go: Next from the last slide, Previous from the first, or a slide not played (a saved project cannot name a slide that does not exist).

The **legend** in the toolbar shows each type's line and how many the course has; its tooltip says what the type is.

## The details panel (N10)

On the right, for the chosen slide: a larger picture, its number and title, "Start of the course" on the first slide, its objects, triggers, layers and length, **Open** and **Preview from Here**, its layers, where it **leads to** and **arrives from** (each with its type, a click choosing that slide), and how many of its jumps go nowhere.

**Preview from Here** plays the course from the slide to its end: a preview scope `from` (`scopeProject` in `publish`, unit-tested), leaving out the slides before it as the other scopes do.

## The rest

- **Start** on the first slide's card.
- **A map** under the details: a row of marks per scene, one per slide, the chosen one filled; a mark chosen chooses its slide and shows its card.
- **Cards or List:** the list is a table, a row a slide: number, title (choose; double-click opens), scene, leads to, arrives from, triggers, length.

## Not in this package

- Drawing Next links, or arrows in the list view.
- Dragging the map's view.

## Done when

- [x] The legend's counts, the arrows' types, a slide's details and counts, the map and the list match the course built in the test, as the model counts it (e2e `overview-details.spec.ts`).
- [x] Preview from Here plays from the chosen slide (e2e; unit `scope.test.ts`).
- [x] `courseLinks` and `unresolvedLinks` (unit `course-links.test.ts`).
