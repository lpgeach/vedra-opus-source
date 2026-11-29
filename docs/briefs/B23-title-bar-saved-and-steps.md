# B23: the title bar's saved label and recent steps

**Plan:** "A label saying whether the project is saved, and a list of recent steps beside Undo." Done when: "the label follows edits and saves, and choosing a step undoes to it (e2e). With B31 and B32, check the bar at its narrowest."

## The saved label

After Undo and Redo, in small muted words: **Not saved yet** (a project with no file yet, changed or not), **Saved**, or **Unsaved changes**. It follows the session's file and the same flag as the status bar (`session.dirty`).

## Recent steps

- A narrow button with a down arrow right after Undo, named **Recent steps**, opens a menu (**Undo back to**) of the last 15 steps, newest first, in words ("Add a slide", "Move", "Change a trigger").
- Choosing a step undoes it and every step after it. Redo brings them back one at a time, as now.
- The words: a gesture keeps its own ("Move", "Resize", "Format"); a command has words in `renderer/step-words.ts`, a table typed by every command name, so a new command does not compile without them.
- The model's history lists its steps (`history.undoLabels`, newest first, a gesture in progress first).

## At its narrowest

The bar's left side grows by the button and the label. At 960 px the course title must still sit clear of both sides' buttons: `e2e/title-centre.spec.ts` checks that (it needs a real window, so it runs on a Mac or Windows, not headless Linux).

## Done when

- [x] The label follows edits and saves: Not saved yet, Saved, Unsaved changes (e2e `recent-steps.spec.ts`).
- [x] Choosing a step undoes back to it, and Redo brings the steps back (e2e); `undoLabels` (unit).
- [x] The title stays clear of the buttons at 960 px (e2e `title-centre.spec.ts`).
