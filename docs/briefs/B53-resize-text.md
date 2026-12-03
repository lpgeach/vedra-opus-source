# B53: "Resize text" for "Shrink text"

**A tester, 2026-12-01:** "I suggest changing the option text from 'Shrink Text' to 'Resize Text'. It seems more appropriate since it also grows to the font size set when increasing the size." Luke: implement the suggestions (alpha 10).

## What

The autofit choice that fits a box's text to the box scales the text down when it overflows and back up to its own size when there is room. It is named for that: **Resize text to fit** on the ribbon's Fit group, **Resize text** in the Format panel's Autofit list. The saved value (`shrinkText`) and its icon are unchanged, so no project changes.

The help says "Shrink text to fit" (`objects.md`, `the-editor.md` in the downloads repository); it is changed with alpha 10's release, when the app that says it is out.

## Done when

- [x] The ribbon and the Format panel say it, and the tests use it (`text-edit.spec.ts`).
