# B32: Help always in sight

> **Changed by B45 (Luke, 2026-11-28):** the button opens the help in one click, not the menu. `app:showHelpMenu` is gone; the Help menu stays in ☰.

**Luke, 2026-11-28:** "i also want 'help' to be visable at all times to the user so maybe just before the feedback button". He then asked for all of the interface review in alpha 8, whose N3 suggests Help as a short menu; asked to choose between a menu and one click, he said "continue", so the menu was built, as planned.

## What

- A **Help** button in the title bar, just before **Feedback**, on the Welcome screen and in the editor, whichever ribbon tab is showing.
- It opens the **Help menu** just below itself: the application menu's own Help submenu, as the ☰ button opens the whole menu (B1). So each item is exactly the menu bar's: Vedra Opus Help (first), Send Feedback, Donate, Project Repository, Open Demo Course, Third-Party Notices, the update items and the crash report items.
- It works from the keyboard (a native menu, opened with Enter or Space on the button).

## How

- `app:showHelpMenu` takes the point below the button, like `app:showMenu`; main finds the Help submenu by its `help.guide` item and pops it up in the window.

## Done when

- [x] The button shows just before Feedback, within the bar, on the Welcome screen and in the editor, and opens the Help menu (its first item Vedra Opus Help) just below itself, by mouse and keyboard (e2e `help-button.spec.ts`, the menu stubbed).

## Not in this package

- **Keyboard Shortcuts** in the menu: B34.
- **An About window:** none is planned in a package yet; Luke decides what it shows.
- **One click straight to the help,** if Luke prefers it to the menu: `app:showHelpMenu` would become `shell.openExternal(HELP_URL)`.
