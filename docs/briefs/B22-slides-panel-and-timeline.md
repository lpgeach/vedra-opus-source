# B22: the Slides panel and the timeline

**Plan:** "A search box, scenes as collapsible groups with counts, and badges on thumbnails (triggers, length). On the timeline, narration as the top row, a type tag on each row, and Timeline and Notes as tabs down the panel's edge. With N7: the narration row always shows, with **Add narration** and a line on what it is for when empty; play sits beside the time, 'current / length'." Done when: "each is tested, including with the demo course, and the 200-slide performance budget still passes."

**Luke, 2026-11-29:** "keep going until all updates are done". Built without a mock-up.

## Part A: the Slides panel

- **Find a slide**, a search box above the list. It keeps the slides whose number or name contains what is typed (case ignored), in every scene and bank, and hides scenes and banks left empty. Escape clears it. "No slide matches" when none does. (B24 adds searching inside slides and for commands.)
- **Scenes fold.** Each scene's heading is a button (`aria-expanded`) with the scene's name and how many slides it has ("Scene name, 5 slides" to a screen reader). Folded scenes stay folded until unfolded, for as long as the project is open; a scene unfolds when one of its slides is chosen elsewhere (the Overview, the stage's links). While searching, every scene with a match shows unfolded.
- **Badges on each thumbnail:** its triggers (a lightning mark and the number, when it has any) and its length in seconds. Both are also the slide button's description ("3 triggers, 5 seconds"), so names stay "1 Title" as now.

## Part B: the timeline

- **Narration, the top row.** The slide's sounds come first, under a **Narration** heading row, before the objects (front first, as now). With no sound, the row still shows: **Add narration** (a menu: Record Audio…, Text to Speech…, Import a sound…) and a line saying what it is for: "A voice or sound that plays with this slide."
- **A type tag on each row:** what kind of object it is (Text box, Picture, Sound…), in the words of the Object panel (B19), shared from one list (`OBJECT_KINDS`).
- **Play beside the time:** "1.5 / 5.0 s", the playhead's time and the timeline's length, beside Play.
- **Tabs down the panel's edge:** the bottom panel's tabs (Timeline, States, Notes, Captions) run down its left edge, leaving the full height to the timeline. They stay a tab list (arrow keys up and down).

## As built

- The badges sit on a small line under the slide's name, not on the thumbnail: at 48 px wide it has no room for two.
- The timeline's label column is 230 px (was 170) to fit each row's kind.
- Eleven tests found slide n as the Slides panel's n-th button; they now use its n-th slide (`.slide-item`).

## Not in this package

- Narration on layers (the timeline shows the base layer, as now).
- Searching inside slides: B24.

## Done when

- [x] Find a slide, folding scenes with counts, and the badges (e2e `slides-and-timeline.spec.ts`, with the demo course).
- [x] Narration row with and without a sound, Add narration's menu, type tags, the time and length, and tabs down the edge (e2e).
- [ ] The 200-slide performance budget still passes (`e2e/performance.spec.ts`, which is skipped on macOS by Luke's rule: **not yet run**; it runs in CI, which these commits skip).
