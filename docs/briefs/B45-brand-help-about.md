# B45: the logo left to right, Help in one click, and About

**Luke, 2026-11-28:**

- "the maintainer should keep a placeholder, open help on one click";
- on the About window, "what do you suggest" (the suggestion below), then "perfect do that";
- "regarding the logo it should be logo then name … left to right on the main menu, and in the app to the left of the hamburger menu i want the app logo".

## What

- **The logo then the name, left to right:** the VO mark, then "Vedra Opus" in Outfit ("Vedra" bold, "Opus" regular, as in the full logo). On the Welcome screen (large) and in About (medium). The name is real text, so the heading reads "Vedra Opus"; the mark is hidden from screen readers. One component, `BrandLockup`.
- **The mark at the far left of the title bar,** before ☰, on every screen, named "Vedra Opus" for screen readers.
- **Help in one click:** the title bar's Help button opens the published help (`app:openHelp`), replacing B32's menu. The Help menu stays in ☰.
- **About Vedra Opus:** Help → About Vedra Opus on Windows and Linux (last, as they put it); on a Mac, the app menu's first item, in place of the system's own panel. It shows:
  - the logo then the name;
  - "Version …" and the computer ("macOS 27.2.1", "Windows 11", "Linux");
  - **Copy Details:** the version, the computer, and the Electron and Chromium versions, through the app's clipboard call;
  - the licence (GPL-3.0-or-later), and that it collects nothing and goes online only when asked;
  - Help, Send Feedback, Donate, Source Code (`app:openSource`, the public source) and Third-Party Notices.
- **The Welcome screen's version line** names the computer as About does, not "darwin".
- **The `.deb` keeps its placeholder maintainer** (recorded in the handover).

## Done when

- [x] The Welcome screen shows the mark then the name on one line, and the title bar the mark before ☰ (e2e `brand.spec.ts`, changed for the new layout: it asked for a logo taller than wide).
- [x] The Help button opens the help in one click, by mouse and keyboard (e2e `help-button.spec.ts`, changed from B32's menu).
- [x] About opens from its menu, shows the version and computer, copies the details, links on, and closes (e2e `about.spec.ts`).
