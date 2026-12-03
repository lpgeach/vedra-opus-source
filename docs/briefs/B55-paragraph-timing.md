# B55: timing for paragraph animations

**A tester, 2026-12-01:** "Any chance we can modify when the next paragraph gets animated in?" Luke chose: paragraphs come in one after another with a gap the author sets, or each waits for a click (or Next), as in presentation software. Alpha 10.

## What

Beside **By paragraph** on the Animations tab, a timing button ("0 s gap ▾", "On click ▾") opens the choice:

- **One after another, with a gap of _n_ s** (entrance or exit): seconds between one paragraph ending and the next starting; 0 is how it was.
- **Each on a click, or Next** (an entrance): the first paragraph comes in with the timeline; the slide's timeline then waits, and each click anywhere on the slide, or Next, brings the next paragraph. When the last is on its way the timeline carries on. A single paragraph does not wait.

While it waits, the player's Play button stays as it was (it is not the learner's pause), and Next is offered, on the last slide too.

## How

- **Format 47:** an effect's optional `paragraphGap` (0–30 s) and `paragraphOnClick`. Migration 46 → 47 changes nothing (both optional); legacy fixture `v46-two-slides`.
- **Engine:** `effectLength` counts the gaps (`paragraphStep`). A layer stops where an on-click entrance starts (`clickBuildAt`), and waits (`waitingFor`, part of `isPaused` but not the view's `paused`). The slide keeps each such entrance's paragraphs shown so far (`builds`); its effect time comes from them, not the playhead. `stageClick()` (new) and `next()` bring the next paragraph. Moving the playhead with the seekbar, or a layer starting again, forgets them: the paragraphs follow the playhead.
- **Renderer:** each paragraph's delay is its index times its duration and the gap.
- **Player:** a press and release on the slide (not a drag) calls `stageClick()`.
- **Editor:** the timeline's entrance bar is as long as `effectLength`; scrubbing moves the playhead, so it plays the paragraphs back to back without waiting.

## Done when

- [x] Gaps lengthen the effect; on clicks, the timeline waits at the object, a click and Next bring the next paragraphs, Next does not leave the slide while one waits, and the seekbar ends the waiting (`paragraphs.test.ts`).
- [x] In the editor the gap lengthens the bar; in Preview the second paragraph waits for a click on the slide and the third for Next (`paragraph-timing.spec.ts`).
