# B47: imported fonts

**From feedback on the feedback site** (2026-11-27): "let the user import fonts". **Luke, 2026-11-28:** implement it "as far as we can without encountering licencing issues".

## What

- **Design → Import Font…** opens a dialog: what importing does, a **licence reminder**, the fonts imported so far (each shown in itself), and **Choose Font Files…** (the media file dialog).
- Font files (`.ttf`, `.otf` and `.woff2` as before, and now `.woff`) come in as project media of kind `font`, as before. The Media panel names the font each is used as.
- **The font's name** is its file name without the extension (quotes and backslashes removed): "Lobster-Regular.ttf" is "Lobster-Regular". So the saved project format needs nothing new (`fontFamilyOf`, `importedFonts`, `fontFaceCss` in the model).
- **Where it works:**
  - **Editor:** loaded with `FontFace` while the project is open (`useImportedFonts`). The editor's content policy now lets fonts load from the project's media store (`font-src … vedraopus-asset:`), as pictures and sound already do.
  - **Preview and published courses:** the player declares `@font-face` for each, at the same addresses as the course's other media, and removes them when it is closed. Publishing already copies every media file.
- **Font lists:** "Imported with this course" first in the Font list, and in the Theme dialog's suggestions.

## Licences

- **No font is bundled.** The author brings their own, and the reminder says to import only fonts whose licence allows embedding, since a published course carries the file to learners.
- **The test** uses Inter, already a dependency (SIL Open Font License), copied under another name at test time; no font file is committed.

## Not in this package

- Reading a font's own name from inside the file (its `name` table). The file name is used instead.
- Bold and italic files joined into one family: each file is its own font name.
- Checking a font's embedding permission bits.

## Done when

- [x] An imported font is listed, draws text in the editor, and loads and draws the text in Preview and in a published course (e2e `imported-fonts.spec.ts`).
- [x] Family names, the list of imported fonts and the `@font-face` rules (unit `fonts.test.ts`).
