# B37: Object, Slide and Course on the right

**From the interface review (N12), planned for alpha 8.** Luke chose, from three mock-ups, the Object / Slide / Course switch (2026-11-28), then: "go back to the split panels as well", "triggers is duplicated!! for object and slide we dont need that, course check should be accessibility check", and "the tabs may be redundant switching through now".

## What

- **The upper right panel's tabs are what it edits:** **Object** (the selected object's format), **Slide** (the slide's triggers and the course's variables), **Course** (the accessibility check). Each shows one thing; nothing is shown twice.
- **It follows the selection:** selecting an object opens Object; clearing the selection, from Object, goes to Slide. Course changes only when chosen.
- **Counts** (B36): Slide shows the slide's triggers ("10 triggers on this slide"); Course the accessibility problems ("1 accessibility problem").
- **The lower panel stays:** Slide Layers and Slide Properties, whatever the upper panel shows, with the divider between them as before (B17).
- **Course** also points to the Design tab, where the theme, player, tracking and translation are set.
- **Commands land in the right place:** New Trigger (Insert, right-click) opens Slide; Alt Text… and Size and Position… open Object.

## How

- The store keeps `rightScope` (`object`, `slide`, `course`); `showRightTab('format' | 'triggers' | 'check')` opens the scope that shows it (`SCOPE_OF`). `select` moves the scope as above.
- The tabs keep the tab list's name, "Right panel".

## Tests

About 90 test steps that opened "Format", "Triggers" or "Check" now open "Object", "Slide" or "Course"; what they check is unchanged. `right-panels.spec.ts` expects the new tab names; `tab-counts.spec.ts` the new descriptions; `ui-strings.spec.ts` the pseudo-locale's Course.

## Done when

- [x] The upper panel's tabs are Object, Slide and Course, the lower panel's Slide Layers and Slide Properties, with the divider (e2e `right-panels.spec.ts`), and every e2e test that uses the panel passes.
- [x] The counts are on Slide and Course, said in words (e2e `tab-counts.spec.ts`).
