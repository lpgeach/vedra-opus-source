# B59: reporting crashes and errors from the app

**Luke, 2026-12-03:** "i want any crashes or bug reports to have a send report button and for that to be sent to the feedback website, and i need to be able to recover them on the feedback website". For alpha 10.

This changes P11.5's rule that the app sends nothing (`docs/briefs/P11.5-hardening.md`, part C): Luke asked for it. A report leaves the computer **only when the author presses Send Report**, after seeing exactly what will be sent. Nothing is sent automatically, and the no-telemetry test still holds for everything else.

## What gets a Send Report button

| Problem                                                                                   | What the author sees                                                                                                                                                                                                                                                            |
| ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **The editor's window crashes** (`render-process-gone`, anything but a clean exit)        | Main sets the open project aside, reloads the window, and the window opens the Send Report dialog. Unsaved work is offered back on the Welcome screen as after any crash; a project with nothing unsaved opens again. Before, the window stayed blank until the app was closed. |
| **The editor fails to draw** (an error while React renders, which used to leave it blank) | A page in place of the editor: "Something went wrong", with **Send Report…** and **Reload**. Reload sets the project aside as a crashed window does (main holds its latest copy), so unsaved work is offered back.                                                              |
| **An error nothing caught** in the editor or in main (uncaught exceptions and rejections) | The banner at the top of the window: "Something went wrong: …", with **Send Report…** and Dismiss. Electron's own "A JavaScript error occurred in the main process" box no longer appears for main's.                                                                           |
| **An error the app shows** (the banner; publishing, video, translation errors in dialogs) | A **Send Report…** button beside the message.                                                                                                                                                                                                                                   |
| **A crash the app could not catch** (main itself crashing, or the app being killed)       | Nothing new. Electron's crash reporter still keeps these on the computer when Settings → Keep crash reports is on; they are not sent.                                                                                                                                           |

**A test report** (Luke, 2026-12-03: "i want a test button to send a test report as well so like an f key? like f5"): **Help → Send a Test Report…**, on **F5**, opens the same dialog for a report that says it is a test ("Test report: nothing went wrong…"), so a tester or Luke can check that reports reach the site. It is sent only from the dialog, like any other.

The same problem is offered once: an error that repeats does not keep opening the banner.

## The dialog

**Send a Report**:

- What happened, in a line.
- **What were you doing?** (optional).
- **Name** and **Email** (optional, remembered on this computer for next time), **You may email me about this**, and **Show my name and email on the testers' Discord**: the feedback site's own choices.
- **What is sent**, opened by a click: the whole report as text, exactly as it will go.
- **Don't Send** and **Send Report**. When it has gone: "Sent. Thank you. Reference …"; if it could not go: why, and **Copy Report** so it can be sent another way.

## The report

Made by main (`apps/desktop/src/main/problem-reports.ts`), never by the page:

- the app's version, the system and its version, the processor, Electron's, Chromium's and Node's versions, the language;
- what happened: a crash (with Electron's reason and exit code) or an error (its message and stack), where (the window, the editor, main), and when;
- the other problems this session, up to ten, each its message only.

**Kept out:** the project and its content; the user's name in paths. Every path inside the user's home folder starts `~`, any other `/Users/…`, `/home/…` or `C:\Users\…` folder becomes `~` too, and the app's own folder becomes `<app>`. A file name the author chose (an error about "Course.vedraopus") can stay: they see the report before sending it.

**Limits:** the report is at most 32,000 characters (a long stack is cut), the note 5,000.

## Where it goes

`POST https://vedra-opus-feedback.vercel.app/api/report` with JSON, sent from main with Electron's `net.fetch` (it follows the system's proxy). Tests point it at their own server with `VEDRAOPUS_REPORT_URL`.

A crash that was not reported before the app closed (the author chose neither button) waits in `<userData>/reports/` and is offered at the next start. Up to five wait; any older than 14 days are deleted.

## The feedback site (`lpgeach/vedra-opus-feedback`)

- **`/api/report`** checks the report with its own schema (no form, so the form's bot checks do not apply), limits each address to ten reports in ten minutes, and refuses a body over 64 KB.
- It is stored as an entry like any feedback, of a new kind, **"Crash or error report"**, not offered on the form. The summary is what happened; the details are the author's note; the report is kept with the entry.
- **Recovering them:** the inbox's kind filter has the new kind. The entry shows the report in full, with **Download report** (a `.txt` file) and Copy. The export includes it.
- **Discord** and the email to Luke, as for all feedback (AGENTS.md there): the post has the summary, note and version, and the report attached as `report.txt`; the name and email only if the author ticked to show them. The email says only that a report came.

## Done when

- [x] The report's text, its paths, its limits and the waiting reports are unit-tested (`problem-reports.test.ts`).
- [x] e2e (`problem-reports.spec.ts`), against a local server standing in for the site: an uncaught error in the editor sends a report with the author's note; a crashed window comes back, offers the report, and sends it; an error in main does the same; a report not sent waits for the next start; Don't Send sends nothing.
- [x] The privacy e2e still passes: nothing leaves the machine unless Send Report is pressed.
- [x] The site: unit tests for the report's schema, storing and Discord message; typecheck, lint, format, build.
- [x] The site deployed before alpha 10 is published: PR #11 merged, `/api/report` live (2026-12-03). No report has been sent to it yet: the first posts in the testers' Discord.

## As built (session 127)

- **Main:** `problem-reports.ts` (`ProblemReports`, `composeReport`, `scrubPaths`, `reportBody`), no Electron in it. `index.ts` gives it the facts (`reportFacts`), `net.fetch`, `<userData>/reports`, and `VEDRAOPUS_REPORT_URL` for tests; it handles `uncaughtException` and `unhandledRejection` (`mainProblem`) and the window's `render-process-gone` (three in a minute: a message, and the app closes). `ProjectSessions.setAsideAfterProblem()` writes the working copy, then either adds it to the recovered projects (unsaved) or returns its file to open again.
- **IPC:** `report:record`, `report:waiting`, `report:preview`, `report:send`, `report:dismiss`, `report:reloadWindow`; the event `event:problem`. The page can report only problems in the editor (`place` is main's to set).
- **Page:** `problems.tsx` (`watchForProblems`, `ProblemBoundary` around `<App>` in `main.tsx`), `components/ReportDialog.tsx` (`ReportDialog` through a portal, so it opens over other dialogs; `SendReportButton`). `App.tsx`: the problem banner, Send Report… on the error banner, and the waiting crashes offered one at a time. Send Report… also beside the publish, video and translation errors.
- **Settings:** `reporter: { name, email }`, main's own (kept by `fromPage`), saved when a report is sent.
- **The site** (`lpgeach/vedra-opus-feedback`, branch `app-reports`): `src/lib/report.ts`, `src/app/api/report/route.ts`, the kind `crash` and area `app` (`ALL_KINDS`, `ALL_AREAS`; the form keeps `KINDS` and `AREAS`), the entry's `report`, `/admin/<id>/report` (download), `CopyButton`, the export's Report column, `report.txt` on Discord. "May we email" is kept only with an address.
- **Privacy:** `PRIVACY.md`, the README and `help/settings-and-updates.md` say what a report holds and that it goes only when sent. The policy also now says feedback is posted to the testers' Discord, which it had not said since session 126.
