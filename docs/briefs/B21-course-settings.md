# B21: Course settings as a page

**Plan:** "A list of sections on the left, a search, and a mark on sections that need attention (such as completion not set). With N9: course totals (slides, objects, triggers, variables, questions, media)." Done when: "today's course dialogs' settings are all there and saved as before, the marks and totals are tested, and there is a way back to the slides."

**Luke, 2026-11-29:** "keep going until all updates are done". Built without a mock-up, on the patterns he approved for the right panels (B19) and the File panel (B20).

## Where it is

- **Design → Course → Course Settings**, the first command of the group. It is a page, not a window: it takes the place of the slide (or the Overview) below the ribbon, as the Overview does.
- **Back to slides:** a button at the top of the page, and Escape when nothing inside has the focus. It returns to the view the author left (Slide View or Overview).
- Tracking… and Player… stay on the Design tab as quick windows. The page shows the same forms (the same components, `TrackingForm` and `PlayerForm`), so a setting is saved by one piece of code wherever it is changed.

## The page

On the left, a list of sections, with **Find a setting** above it; on the right, the chosen section.

| Section           | What it holds                                                                                                                                                         |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Overview**      | The course's title and slide size (as on the title bar and Design → Stage Size), and its **totals**: slides, objects, triggers, variables, questions and media files. |
| **Tracking**      | The Tracking form: completion, what the LMS is told, resuming. Apply saves, as in the window.                                                                         |
| **Player**        | The Player form: features, seek bar, menu, tabs, look and words. Each change saved at once, as in the window.                                                         |
| **Variables**     | How many, and **Edit Variables…** (the Variables window).                                                                                                             |
| **Accessibility** | How many problems the accessibility check finds, and **Show the Check** (the right panel's Course tab).                                                               |
| **Publishing**    | What the course was last published as (web, SCORM 1.2 or 2004, xAPI, cmi5), and **Publish…**; **Translation…**.                                                       |

### Totals (N9)

From `courseTotals(project)` in the model, counting what is in the scenes (question banks are counted under questions):

- **slides:** every slide in every scene;
- **objects:** every object on every slide's layers, the objects inside groups included;
- **triggers:** every trigger on every slide;
- **variables:** the project's variables;
- **questions:** question slides in the scenes and in the banks;
- **media:** the project's media files.

### Marks

A section that needs attention has a mark (a dot and, for screen readers, "needs attention" in its description), and its page says why:

- **Tracking:** completion is by a result slide that no longer exists; or completion is "only when a trigger completes it" and no trigger completes the course, so the course can never be completed. (Telling the LMS "passed" with no quiz is not marked: completing then counts as passing, `reportStatus` in the engine.)
- **Accessibility:** the check finds problems.

These are `trackingAttention(project)` in the model (pure, unit-tested); the accessibility count comes from the existing `accessibilityIssues`.

### Find a setting

Filters the sections by the words of their settings (each section lists its settings' names). A section that matches stays; the first one is chosen. "No setting matches" when none does.

## Not in this package

- Moving Publish's own settings (target, identifier, version) into the page: they are chosen as the course is published, and stay in the Publish window.
- Removing the Tracking and Player windows.

## Found while building

- The Tracking form's radio group was named `completion`; with the window open over the page, both forms' radios were one group and clicking one did nothing. Each form now names its group (`useId`).

## Done when

- [x] The page holds the Tracking and Player settings, saved as from their windows (e2e).
- [x] Marks: shown and cleared as the course changes (unit `trackingAttention`; e2e for the Tracking mark. The Accessibility mark is the existing check's count and is not tested on the page).
- [x] Totals right for a course with groups, layers, banks and media (unit `courseTotals`), and shown on the page (e2e).
- [x] Find a setting, and Back to slides (e2e).
