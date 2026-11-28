# B31: the views on the View tab

**Luke, 2026-11-28:** "on the view tab we have feedback master, we need othe views to choose here as well as from this area we cant return to slide view or overview … not having it where the user just clicked can cause confusion."

## What

- The View tab's **Views** group holds four choices: **Overview**, **Slide View**, **Master View** and **Feedback Master**. The one showing is marked.
- **In the feedback master** (the master or one of its layouts), **Feedback Master** is marked on the tab, not Master View. The title bar still marks **Master View**, as the feedback master is part of it.
- **The title bar's three view buttons stay** where they are. Nothing moves; the tab gains the choices.
- **Also (N6, from the interface review):** the View tab gets a **Zoom** group with **Fit** and **100%**, doing what the stage toolbar's buttons do.

## How

- The group is a radio group ("Views"), like the tab's Theme group: one view at a time. Its choices are radios, so their names do not clash with the title bar's buttons of the same names, which twenty tests click by name.
- Choosing one calls what the title bar calls (`editor.setView`, `editor.openMaster`), or `editor.openMaster(feedbackMaster.id)` for the feedback master.
- Feedback Master is dimmed when the project has none.
- **Master View on the tab opens the slide masters:** the one last edited if it was a slide master, else the first. (The title bar's Master View still reopens whichever master was last edited, the feedback master included.) A project with no slide master yet has only the feedback master to show, so there both choices show it, and the tab marks Feedback Master.

## Done when

- [x] Each view can be chosen from the View tab, and the one showing is marked there and in the title bar; from Feedback Master, Slide View and the Overview are reached without leaving the tab (e2e `view-tab.spec.ts`).
- [x] Fit and 100% on the View tab set the stage's zoom as the toolbar's do (e2e).

## Not in this package

- The accessibility checker on the View tab (N6): it is a right-hand panel tab today; B36/B37 decide where panels' tabs go.
- New help pictures until the next release's `npm run help:shots`; the text of `the-editor.md` and `quizzes.md` is updated here.
