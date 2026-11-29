# B41: script and course-data export, and review comments

**Luke, 2026-11-29:** "Files only": the script and course data exported as a document or spreadsheet; reviewers get a review copy of the published course, and their comments come back as a file the author imports. No server. Nothing leaves the computer except as files the author hands on.

Two parts, one branch each.

## Part A: script and course data

- **File → Export Script…** (and the File panel's Share column): a Word document (.docx) of the course's words, slide by slide: number, title and scene; the words on screen (text boxes, buttons, shapes' text, questions, on every layer); and the notes (the narration script). For reviewers, voice artists and subject experts.
- **File → Export Course Data…**: a spreadsheet (.csv, UTF-8 with a byte-order mark so spreadsheet programs read accents) with a row for every slide, object, trigger and variable: Type, Scene, Slide number, Slide, Layer, Name, Kind, Start (s), Length (s), Alt text, Details (a trigger's sentence as the Slide panel writes it; a variable's type and default).
- **Safe in a spreadsheet:** any cell starting with `=`, `+`, `-` or `@` gets a leading apostrophe, so a course's words never run as a formula.
- The page builds the rows (`renderer/course-export.ts`, unit-tested); main asks where to save and writes the file (`project:saveScript`, `project:saveCourseData`).
- The model gives each slide's words apart from its notes (`slideTexts`, beside `slideSearchText`).

## As built (part A)

- On screen means the objects' words (states' words too); not alt text (the course data has its own column), the slide's title or a layer's name. Find a Command or Slide (B24) searches the same words now.
- The Word packaging is shared with the translation document (`writeWordDocument`).

## Part B: review copy and comments

To be designed in its own brief before building: a review copy of the published course with a comment button and a way to save the comments as a file; File → Import Review Comments… and a list of them in the editor.

## Done when (part A)

- [x] Script rows and the course-data table from a course with layers, triggers and variables; formula-like cells made safe (unit `course-export.test.ts`, `script-document.test.ts`, `slide-text.test.ts`).
- [x] Both exports from the File panel write their files (e2e `course-export.spec.ts`, with the demo course).
