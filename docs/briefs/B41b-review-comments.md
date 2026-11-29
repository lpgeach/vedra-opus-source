# B41 part B: a review copy, and review comments

**Luke, 2026-11-29:** "Files only": reviewers get a review copy of the published course; their comments come back as a file the author imports. No server.

## The review copy

- **Publish → Review copy** (a target beside Web): the course as published for the web, plus a **Comment** button in the player's corner. No LMS; it tracks nothing.
- **Comment** opens a small panel over the course: the reviewer's name (remembered in that browser), the comment, **Add**. The slide's comments are listed under it. Each comment notes its slide and where the slide's timeline was.
- **Save Comments** downloads them as a file (`<course> comments.json`) for the reviewer to send back however they like. The course sends nothing anywhere.
- Comments are kept in that browser (local storage) until saved, so closing the course loses nothing.

## The comments file

`{ "kind": "vedraopus-review-comments", "version": 1, "course": { "id", "title" }, "comments": [ { "id", "slide", "slideTitle", "author", "text", "at", "time" } ] }`. Read with a schema; text and names have length limits; shown as plain text, never as markup.

## Comments in the editor (format 43)

- **File → Import Review Comments…** reads one or more comments files. Each comment is added once: importing a file twice adds nothing new. One undo step per import.
- The project keeps them: `reviewComments`, each `{ id, slide, slideTitle, author, text, at, time, resolved }`. Format 43, with a migration (an empty list) and a legacy fixture. `publish.target` gains `review`.
- A **Comments** tab in the bottom panel lists the current slide's comments: who, when, the words; **Resolve** (kept, marked done; **Reopen** undoes it) and **Delete**. A comment whose slide is gone is listed under "Slides no longer in the course", by the slide's title then.

## As built

- Choosing Review copy in the Publish window does not suggest a zip, as moving to an LMS target does: it is a web course.
- The three new commands have words in the Recent steps list (`step-words.ts`).

## Done when

- [x] A review copy shows Comment, keeps comments in the browser, and saves them as a file (player browser test `review.spec.ts`, Chromium and WebKit).
- [x] Imported comments land on their slides once each; resolving and deleting are undoable; format 43 migrates (unit `review-comments.test.ts`, e2e `review-comments.spec.ts`).
