# B34: a keyboard shortcuts window

**From the interface review (N2), planned by Luke for alpha 8 (2026-11-28):** authors can learn the quick ways.

## What

- **Help → Keyboard Shortcuts**, second in the Help menu (so also on the title bar's Help button, B32), opens a window listing every shortcut, grouped by where it works:
  - **File, Edit, Views and slides:** the menu bar's.
  - **On the stage:** nudging (arrows, Shift for further), clearing the selection, group and ungroup, ordering, zoom, panning with Space, the right-click menu.
  - **Timeline:** Space plays or pauses, C adds a cue point while playing.
  - **Text:** bold, italic, underline (the text editor's own).
  - **Window:** the system's own items, with the keys Electron gives them on each computer (Close Window, Quit, Hide, Full Screen, Reload, Developer Tools). Quit has no shortcut on Windows; Hide is the Mac's only.
- Keys are written as the computer writes them: ⌘ and ⇧ run together on a Mac ("⇧⌘S"), "Ctrl+Shift+S" elsewhere. Entries with no shortcut on this computer are left out.
- It works on the Welcome screen and in the editor; Escape or Close closes it.
- **The stage's right-click menu** now shows the shortcuts it was missing: Group (⌘G), Ungroup (⇧⌘G), Bring Forward (⌘]), Bring to Front (⇧⌘]), Send Backward (⌘[), Send to Back (⇧⌘[).

## How

- One list, `shared/shortcuts.ts`, in Electron's accelerator form, with `showKeys`, `ariaKeys` and `canonicalKeys`. The window and the right-click menus take their keys from it.
- The menu bar's accelerators stay in `main/menu.ts`. The e2e test walks the real menu and fails if any accelerator is missing from the window, so a new menu shortcut cannot be forgotten. Keys the stage, timeline and text editor handle themselves are listed by hand, and are checked only by reading their handlers.

## Done when

- [x] The window opens from the Help menu, lists every accelerator in the menu bar, writes keys as this computer does, and closes with Escape and Close (e2e `keyboard-shortcuts.spec.ts`; unit `shortcuts.test.ts`).
- [x] The right-click menu shows the group and order shortcuts (e2e).
