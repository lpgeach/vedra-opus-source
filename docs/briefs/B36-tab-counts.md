# B36: counts on panel tabs

**From the interface review (N5), planned by Luke for alpha 8 (2026-11-28):** show what is there without opening it.

## What

A small count beside a tab's name when there is more than none:

| Tab          | Counts                                                                | In words                          |
| ------------ | --------------------------------------------------------------------- | --------------------------------- |
| Slides       | the course's slides                                                   | "23 slides"                       |
| Media        | the media the Media tab lists (no web-folder files, no video posters) | "24 media files"                  |
| Triggers     | the triggers on this slide (stored slide, not the editing stand-in)   | "10 triggers on this slide"       |
| Check        | the accessibility checker's problems                                  | "1 problem"                       |
| Slide Layers | this slide's layers besides the base layer                            | "4 layers besides the base layer" |

- **Screen readers** hear the count as the tab's description, in words ("No triggers on this slide" when there are none). The count beside the name is hidden from them, and the words sit outside the tab, so **the tab's name stays its own** ("Triggers"), as tests and voice control rely on.
- **The check** runs on a deferred copy of the project (`useDeferredValue`), so a large course never slows typing for it.

**Found by the test:** the words were first put inside the tab, which made its name "Slides 1 slide". They now sit beside the tab list and are linked with `aria-describedby`.

## Done when

- [x] The counts follow adding and undoing a slide, a picture (a media file and a problem), a layer and a trigger; the descriptions say them in words; the names stay the tabs' own (e2e `tab-counts.spec.ts`).
