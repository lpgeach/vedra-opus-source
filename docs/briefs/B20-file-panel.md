# B20: the File panel, and one Settings window

**Plan:** "File as a full-height sheet. Project, Publish, Translation, History, Options and Recent, each item with a line saying what it does. With N11: one Settings window for the app (appearance, updates, crash reports)."

**Luke, 2026-11-29**, on a full-height sheet: "only make file as big as it needs to be without having white space". On the compact mock-up: "love it". So it is a **panel the size of its contents**, not a sheet.

## The File button

- **File** is a button at the start of the ribbon's tab row, before Home, styled as a tab in the accent colour. It is not one of the tabs (a tab list holds only tabs); it opens the panel (`aria-haspopup="dialog"`, `aria-expanded`).
- Shown only with a project open, as the ribbon is. With none, the Welcome screen has the same commands.

## The panel

A dialog (`role="dialog"`, named "File") under the button, as big as its contents, on the B48 glass. Four columns:

| Project            | Bring in                            | Share           | Recent                             |
| ------------------ | ----------------------------------- | --------------- | ---------------------------------- |
| New Project ⌘N     | Import PowerPoint…                  | Publish… F10    | the recent projects, newest first  |
| Open… ⌘O           | Import Articulate Storyline Course… | Export Handout… |                                    |
| New from Template… | Import Slides…                      | Export Video…   |                                    |
| Save ⌘S            |                                     | Translation…    |                                    |
| Save As… ⇧⌘S       |                                     |                 |                                    |
| Save as Template…  |                                     |                 | **Settings…** at the column's foot |

- Each item: its name, its shortcut if it has one (shown per computer, from `shared/shortcuts.ts`), and one muted line saying what it does (the line is the button's description, `aria-describedby`, so names stay short).
- **Recent:** the file name, its folder as the description line; "No recent projects" when there are none. Opening one asks to save first, as Open does.
- Each command does exactly what the application menu's item does: the panel sends the same commands through the code the menu already uses (`runCommand` in `renderer/commands.ts`, handled in `App.tsx`).
- **Closing:** choosing an item, Escape, clicking outside, or File again. Escape and File return focus to File.
- **Keyboard:** focus goes to the first item on opening; Tab and Shift+Tab move through the items; the arrow keys move up and down a column and across columns.
- **History** (in the plan's list) is left out: there is no project history yet to show. **Options** is Settings.

## Settings

One dialog, **Settings…**, from the File panel and from the application menu (the app menu on a Mac, as **Settings…** with ⌘,; File on Windows and Linux, with Ctrl+,).

- **Appearance:** System, Light or Dark (the same choice as View → Theme).
- **Updates:** check automatically (on or off), the channel (stable or beta), **Check Now**.
- **Crash reports:** keep them on this computer (on or off), **Show Crash Reports**. A short line says they are never sent anywhere.

Each change is saved at once, and the Help menu's own items show it.

### Who owns which setting

Today the editor page keeps a copy of all settings and writes the whole copy back on every change (a panel resized, a guide added). So turning on automatic updates from the Help menu, then resizing a panel, undoes it. Fixed here:

- **The main process owns `updates` and `keepCrashReports`.** `settings:save` keeps main's values of those two, whatever the page sends.
- New calls: `settings:setUpdates` and `settings:setKeepCrashReports` change them (and rebuild the menu); `app:checkForUpdates` and `app:showCrashReports` do what the menu's items do. Each returns the settings as now saved, so the page's copy follows.

## Not in this package

- A project history (versions of a project). Not yet planned.
- Pinning or removing recent files.

## Done when

- [x] Every File command is reachable from the panel and works from the keyboard (e2e `file-panel.spec.ts`).
- [x] Each app setting is remembered after a restart, and a menu change is not undone by the page (e2e).
- [x] `settings:save` keeps main's own settings (unit `fromPage`, `shared/settings.test.ts`; and the e2e fails without it).
