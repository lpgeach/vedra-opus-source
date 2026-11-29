# B24: finding things

**Plan:** "Search slides, and a search for any command by name." Done when: "both work from the keyboard, and a test fails if a ribbon or menu command cannot be found."

## Find a Command or Slide

- **Edit → Find a Command or Slide…** (⌘K on a Mac, Ctrl+K elsewhere), and a **search** button in the title bar beside Help. It opens a box at the top of the window: type, and the matches list below it.
- **What it finds:**
  - **Slides**, by number, name, the words on them (text boxes, buttons, shapes' text, questions' words) and their notes. Choosing one opens it in Slide View. B22's Find a slide in the Slides panel stays, for names and numbers.
  - **Ribbon commands**, by name, with their tab and group ("Insert › Media › Picture…"). Choosing one shows that tab and presses the command, as a click would (a folded group is opened first).
  - **Menu commands**, by name, with their menu ("Help › Keyboard Shortcuts"). Choosing one does what the menu item does (`app:runMenuItem`, in main).
- **Keyboard:** Up and Down move through the matches, Enter chooses, Escape closes and gives the focus back to where it was. A combo box with a list box (`role="combobox"`, `aria-activedescendant`).
- **Disabled** commands are listed, marked "not available now", and cannot be chosen.

## How it knows the commands

- **The ribbon:** every tab is drawn once, hidden, when the box opens, and its buttons are read by their names (as a screen reader would read them) with their tab and group. Nothing to keep in step by hand: a new ribbon command is found as soon as it is drawn.
- **The menu bar:** main lists the application menu's items (`app:listMenuItems`: id, path, enabled), and runs one by id (`app:runMenuItem`).

## Not in this package

- Searching inside the media files or the player's words.
- Finding objects on a slide (the timeline lists them).

## Done when

- [x] A test walks every ribbon tab and every menu item and fails if one cannot be found by its name (e2e `find-command.spec.ts`; checked to fail with one tab left out).
- [x] Choosing a slide, a ribbon command and a menu command each works from the keyboard (e2e).
- [x] Slides found by the words on them and their notes (unit `slide-text.test.ts`, e2e).
