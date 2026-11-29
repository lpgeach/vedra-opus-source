# B40: accessibility in the slide's own panel

**Luke, 2026-11-29:** an Accessibility section in the right panel's Slide tab: the reading order (as Tab Order), each text box's role (Heading 1 to 3 or body, saved per text box), and a count of objects missing alt text that selects them.

## The section

Under the slide's triggers, a folding section (as the Object panel's), summarised when folded ("2 missing alt text", or "Alt text · all set · 1 headings"):

- **Missing alt text:** how many of the slide's objects have none, by the course's own accessibility check (so the two always agree). **Show** chooses those at the top of the base layer and shows the Object tab, where alt text is typed.
- **Tab order:** the list and choices that were in Slide Properties (`TabOrder`), now here only; Slide Properties has **Show Tab Order**, which leads here. Two copies of the same control confused screen readers and tests alike.
- **Headings:** each text box on the base layer, as the learner hears it, with **Read as**: Body text, Heading 1, Heading 2 or Heading 3.

## Format 44

A text box's props gain `heading`: 1, 2, 3, or null for body text. Migration 43 → 44 sets null; legacy fixture `v43-two-slides`. Drawn, a heading's words sit in an element with `role="heading"` and `aria-level`, so a screen reader in Preview and published courses reads it as one; it looks the same.

## Done when

- [x] Format 44 migrates; a heading is drawn with its role and level (unit `model/src/headings.test.ts`, `render/src/headings.test.ts`).
- [x] The section counts and shows missing alt text, agrees with the check, and sets a heading that the course reads as one (e2e `slide-accessibility.spec.ts`, in Preview).
