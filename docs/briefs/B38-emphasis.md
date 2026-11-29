# B38: emphasis animations

**Luke, 2026-11-29**, choosing the core set: Pulse, Wobble, Grow/Shrink, Spin and Colour flash; each starts at a time on the timeline, or from a new trigger action "Play emphasis"; with reduced motion, a brief highlight instead.

## The saved format (42)

Each object's animations gain a list, `emphasis` (up to 20):

| Field      |                                                                          |
| ---------- | ------------------------------------------------------------------------ |
| `id`       |                                                                          |
| `kind`     | `pulse`, `wobble`, `grow`, `spin` or `flash`                             |
| `duration` | seconds for one play, 0.1 to 10                                          |
| `repeat`   | plays in a row, 1 to 10                                                  |
| `start`    | seconds on its layer's timeline, or `null`: only when a trigger plays it |

A new trigger action, `playEmphasis` (`object`, `emphasis`), names an emphasis of an object, as `moveAlongPath` names a path; references are checked the same way. Migration 41 → 42 gives every object an empty list. Legacy fixture `fixtures/legacy/v41-…`.

## How it plays (plan §5)

- **On the timeline:** an emphasis with a `start` plays while its layer's playhead is between `start` and `start + duration × repeat`, worked out from the playhead alone, as entrances are: scrubbing, pausing and seeking are exact, and it plays again when the timeline does.
- **From a trigger:** `playEmphasis` starts a run, which moves on with its layer's clock (paused with it) and ends after `duration × repeat`, as a motion path's run does (`credit` for time already gone by in the tick). A run takes the place of any other emphasis on that object; a triggered run wins over one on the timeline while it lasts. Leaving the slide, or the slide's runs being reset, ends it.
- **What the engine says:** `ObjectView.emphasis = { id, time }`, the emphasis and seconds into it. No new events.
- **Drawing it** (`render`, shared by the editor, Preview and published courses): Pulse two quick beats of scale, Wobble a rocking that settles, Grow/Shrink up to 120 % and back, Spin one turn, Colour flash a brightening. Drawn with the element's own `scale` and `rotate` and an added `brightness()`, so it composes with the object's rotation, shadow, entrance, exit and motion path.
- **Reduced motion:** every kind is drawn as the flash.

## In the editor

- **Animations tab → Emphasis:** the five kinds add an emphasis to the selected object (starting where the object starts on the timeline, 1 s, once). The object's emphases are listed below the gallery: kind, start (or "Only by a trigger"), length, plays, Delete.
- **The timeline:** a mark on the object's bar where each emphasis starts.
- **Triggers:** "Play emphasis" in the wizard (object, then which emphasis), described "Play Pulse on Logo".

## Found while building

- Deleting an emphasis left any trigger playing it pointing at nothing; `object.update` now removes those triggers, as it does a deleted motion path's.
- The player only drew objects with an entrance, exit or path; it now draws those with an emphasis.

## Done when

- [x] Model: schema, migration, legacy fixture, command validation, references (unit `emphasis.test.ts`).
- [x] Engine: timeline and trigger plays, pausing, the run's end, reduced motion untouched in the engine (unit `engine/src/emphasis.test.ts`).
- [x] Render: each kind's frames, reduced motion (unit `render/src/emphasis.test.ts`).
- [x] Editor and published course: an emphasis added, scrubbed in the editor and playing in a published course; a Play emphasis trigger (e2e `emphasis.spec.ts`).
