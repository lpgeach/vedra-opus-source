# B33: fuller right-click menus

**From the interface review (N1), planned by Luke for alpha 8 (2026-11-28):** commands where the author is already pointing, the same reason as B31.

Built in two parts.

## Part A: the stage's menu

- **New items**, after the existing ones, for the object right-clicked:
  - **New Trigger…**: the Triggers tab, with the new-trigger wizard open (as Insert → Trigger).
  - **States**: the States tab of the bottom panel.
  - **Timing**: the Timeline tab of the bottom panel.
  - **Animations**: the Animations tab of the ribbon.
  - **Alt Text…** and **Size and Position…**: the Format tab, with the field focused. One object only, as the Format panel shows alt text for one.
  - **Replace Picture…** (a picture only, not locked): pick a picture; it takes the old one's place, as wide as before and centred where it was, its height by the new picture's proportions, and its crop cleared. One undo step for the swap (bringing the file into the project's media is its own step, as with Insert → Picture).
- **Shortcuts shown** beside Cut, Copy, Paste, Duplicate and Delete, as this computer writes them (⌘ on a Mac, Ctrl elsewhere), and given to screen readers with `aria-keyshortcuts`. The items' names stay the commands' names.
- **From the keyboard:** the Menu key or Shift+F10 on the stage opens it at the selection (or the stage's middle). Up and Down move through the items, Home and End go to the ends, Escape closes it; the first item is focused when it opens.
- Items that do not apply are dimmed, as today.

## Part B (next): the Slides panel and the timeline

- Menus of their own for a slide (and a scene) in the Slides panel, and for a row of the timeline.
- **Replace** for video and sound, whose length and trim depend on the file.

**Found while building:** the menu was placed by a guessed height, and the longer menu ran off the bottom of the window when opened low on the screen. It is now measured once drawn and kept inside the window, scrolling if the window is shorter than it.

## Done when (part A)

- [x] Each new item does what its brief line says, for the object right-clicked; Replace Picture swaps the picture, keeps the width and centre, and undoes in one step (e2e `context-menu.spec.ts`).
- [x] The menu opens from the keyboard and is worked by its keys; the shortcuts are shown and given as `aria-keyshortcuts` (e2e).
