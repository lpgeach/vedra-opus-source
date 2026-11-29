# B43 part 1: a phone layout

**Luke, 2026-11-29:** "Phone layout only, first": a second, portrait layout per slide; the same objects, each with its own position and size; the editor switches between Desktop and Phone; the player uses Phone on narrow portrait screens. Tablet later if wanted.

## Format 46

- The course: `phone`: `{ width, height }` (720 × 1280 when turned on), or null for a course with no phone layout (as every course before).
- Each object: `phoneFrame`: its position and size on the phone, or null for "not placed yet". Members of groups too.
- Migration 45 → 46: no phone layout; every `phoneFrame` null. Legacy fixture `v45-two-slides`.

## One view of the course for the phone

`phoneView(project)` (model, pure): the course as the phone shows it: the stage is the phone's size, and each object's frame is its `phoneFrame`, or, when it has none, its desktop frame scaled to the phone's width and centred in its height. Everything that draws or plays a course (render, engine, player, the editor's stage) takes this view unchanged, so the phone is drawn by the same code as the desktop.

## In the editor

- **Design → Phone Layout** turns the course's phone layout on (720 × 1280) or off (the phone frames are kept, unused).
- With it on, the stage toolbar has **Desktop | Phone**. In Phone, the stage shows `phoneView`; moving, resizing and the Object panel's position fields change `phoneFrame` (the first change to an unplaced object starts from its automatic place). **Reset Phone Layout** (in the Phone view's toolbar) puts the slide's objects back to their automatic places.
- Everything else (text, looks, triggers, timing) is the same object in both, edited in either.

## In the course

The player shows the phone view when the course has a phone layout and the window is portrait and narrower than 700 CSS pixels. When the window turns or is resized across that line, the course is drawn again in the other layout, where the learner was (`startCourse`). Preview is the same player: a Preview window made narrow and portrait shows the phone layout.

## As built

- **Text keeps its size** on the phone: the automatic place shrinks boxes, not words, so a headline sized for the desktop is too big for its box until the author resizes it there. Scaling text per layout is for a later part.
- Copying an object on the phone copies it as stored (its desktop frame), so pasting it on the desktop puts it where it belongs.
- Rebuilt after the window turns, the course carries straight on, without asking whether to continue.
- Not on the phone yet: question slides' own swap commands, and motion paths' points, still change the desktop layout.

## Done when

- [x] Format 46 migrates; `phoneView` places unplaced objects and uses placed ones (unit `phone.test.ts`).
- [x] In Phone, moving an object (its X field, and a key, through the stage's own move code) moves it on the phone only; the desktop is unchanged; Reset puts it back (e2e `phone-layout.spec.ts`).
- [x] A course with a phone layout draws the phone positions in a narrow portrait window, and the desktop ones when turned (player browser test `phone.spec.ts`, Chromium and WebKit).
