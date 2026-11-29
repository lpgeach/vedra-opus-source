/**
 * The words on each slide, for finding slides by them (B24): its title, the text of its objects
 * on every layer, its question's words and its notes. Read through the translation units, which
 * already list every piece of text a learner meets.
 */
import { idsInSlide } from './find';
import type { Project } from './schema';
import { everySlide } from './traverse';
import { inlineText, translationUnits } from './translation';

/** Each slide's words, by slide id, lower case, for scenes' and banks' slides. */
export function slideSearchText(project: Project): Map<string, string> {
  const slideOf = new Map<string, string>();
  for (const { slide } of everySlide(project)) {
    for (const id of idsInSlide(slide)) slideOf.set(id, slide.id);
  }
  const words = new Map<string, string[]>();
  for (const unit of translationUnits(project)) {
    // A unit's id names what holds the text second: "object/<id>/…", "slide/<id>/notes".
    const owner = slideOf.get(unit.id.split('/')[1] ?? '');
    if (!owner) continue;
    const list = words.get(owner) ?? [];
    list.push(inlineText(unit.source));
    words.set(owner, list);
  }
  return new Map(
    everySlide(project).map(({ slide }) => [
      slide.id,
      // The title is one of the slide's units.
      (words.get(slide.id) ?? [slide.title]).join(' ').toLowerCase(),
    ]),
  );
}
