# B51: a more professional demo course

**Luke, 2026-11-29 and 30:** "another pass at the demo course, can we make it look a lot more professional please? and any way of producing a better voice for the vo?"; then "look at ESA branding and ESA brand guidelines and make it all as close to that as possible, without using the ESA logo"; asked how close, "close to esa including typeface please"; for the voice, "go with emma".

## What

- **The look, after the European Space Agency's public colours:** Deep Space (#003247) behind every slide, its published tint Deep Space −1 (#335E6F) for panels and rules, white headings, pale words, and a teal of our own (ESA's "Pure Teal" is not published) for section labels, marks and icons; a deeper teal for buttons, so white words on them stay readable. Square corners.
- **Not ESA's own:** no ESA logo; not ESA's typeface, NotesESA, which is not free to embed in a course we publish. Headings are in **Outfit** (the app's typeface) and words in **Inter**, both SIL Open Font License, carried in the course as imported fonts so every learner sees them. ESA's detailed colour and layout rules sit in a restricted part of its brand portal; this follows what is public.
- **The same frame on every content slide:** the section in small teal capitals over the heading, and a thin rule with the course's name at the foot (left off where the content reaches it). The title and closing slides keep their full-bleed photographs.
- **The narration** remade by Emma, a natural voice (B50): 14 sounds, each a little shorter than Hazel's; captions scaled to the new length and timelines that ran to the narration's end moved with it.
- **The Credits slide and Third-Party Notices** name the voice and the fonts, and say the course is not made by, affiliated with or endorsed by ESA, NASA or the UK Space Agency.

## How

`scripts/demo/restyle.ts` (run with `jiti`) makes the shipped file from the course as it was before B51 (from git), with the app's own model, container, media and speech code, so the result is a valid current-format course. Its first lines say how to run it.

## Done when

- [x] The course opens, its narration is Emma's, and in Preview its slides are Deep Space with headings in Outfit that loads (e2e `demo-course.spec.ts`).
- [x] Luke has seen it (2026-12-01: "demo course looks good").
