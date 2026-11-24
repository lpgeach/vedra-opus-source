# B5 part B, first slice: motion paths, sliders and tables from Storyline courses

**Asked by Luke, 2026-11-24.** He sent the report from importing the NATS sample:

- motion paths drawn as rectangles;
- "move along a motion path" triggers left out;
- sliders and a table left out.

He then asked whether it was fixed. The agreed order:

1. motion paths and their triggers, because they put wrong things on the slide;
2. sliders;
3. tables.

Each goes in as its own commit on `wp/b5b-story-motion-paths`. The clean-room rules of `docs/briefs/B5-storyline-import.md` still hold. The samples stay in `samples/` and are never committed; notes about them stay vague.

## 1. Motion paths

**As found in the two samples:** a motion path is an element of its own in a shape list. Its name ends in `Path`, and `shapeG` is the GUID of the object it moves:

| Element      | `loc`                                                    | Ours                                  |
| ------------ | -------------------------------------------------------- | ------------------------------------- |
| `linePath`   | start (l, t), end (r, b), offsets of the object's place  | `line`, exact                         |
| `customPath` | its bounding box; `pts/pt` hold fractions of it          | `freeform`, exact (at most 500 points) |
| `turnPath`   | start and end; `dir` (`dr`…) is the way it sets off      | `arc` through the turn's middle, reported |
| `arcPath`    | start and end; `dir` is the way it bows                  | `arc`, bowing as ours does, reported  |

- `aniDur` is the duration (`PT5S`). `easingDir` (`none`, `in`, `out`, `inOut`) is the easing. `relativeStart` is the same as ours.
- `reverse="true"` runs the path end to start, so the points are reversed.
- **No counterpart, so reported:** `orientShape` (turning with the path) and `autoReverse` (coming back).
- **Triggers:**
  - `action="Move"` with `other moveG` (the object) and `motionPathG` (the path) becomes our `moveAlongPath`.
  - `event="OnAnimationComplete"` with `other animationG` naming a path becomes our `animationCompletes` with `{ kind: 'path' }`. In the other sample, 28 of its 46 such triggers name a path; the rest are entrances and exits, as before.
- **Paths are no longer drawn as shapes.** Each object picks up its paths as it is converted, so a group whose members move is still split up.
- **A path whose object was not imported** is reported and left out.
- **Paths on masters or layouts** are not imported. The samples have none.

## 2. Sliders

To study once motion paths are in: the samples' `slider` elements and their `OnSliderMoves` triggers, against our sliders (P9.4, format 28).

## 3. Tables

To study after sliders: the sample's `table` element, against our tables (P9.9, format 33).

## Done when

- [ ] Line, freeform, turn and arc paths come through with their points, duration, easing, reversal and relative start; turn and arc are reported as approximated (unit).
- [ ] Move triggers become "move along path", and path-complete events name the path (unit).
- [ ] The test course gains a moving object, and its path plays in Preview (e2e `storyline-import.spec.ts`).
- [ ] The NATS sample's report no longer lists motion paths or Move triggers.
- [ ] Sliders, then tables: their own items, added when each is studied.
