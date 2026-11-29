/**
 * The words on each slide, for finding slides by them (B24): its title, the text of its objects
 * on every layer, its question's words and its notes. Read through the translation units, which
 * already list every piece of text a learner meets.
 */
import { idsInSlide } from './find';
import type { Project } from './schema';
import { everySlide } from './traverse';
import { inlineText, translationUnits } from './translation';

/** A slide's words (B41): what is on screen, on every layer, and its notes. */
export interface SlideTexts {
  onScreen: string[];
  notes: string;
}

/** Each slide's words, by slide id, for scenes' and banks' slides, in course order. */
export function slideTexts(project: Project): Map<string, SlideTexts> {
  const slideOf = new Map<string, string>();
  const texts = new Map<string, SlideTexts>();
  for (const { slide } of everySlide(project)) {
    for (const id of idsInSlide(slide)) slideOf.set(id, slide.id);
    texts.set(slide.id, { onScreen: [], notes: '' });
  }
  for (const unit of translationUnits(project)) {
    // A unit's id names what holds the text second: "object/<id>/…", "slide/<id>/notes".
    const [kind, holder, part] = unit.id.split('/');
    const slide = slideOf.get(holder ?? '');
    if (!slide) continue;
    const words = inlineText(unit.source).trim();
    const entry = texts.get(slide)!;
    if (kind === 'slide' && part === 'notes') entry.notes = words;
    // On screen: the objects' words ("object/<id>/…"), not their alt text, the slide's title
    // or a layer's name.
    else if (kind === 'object' && part !== 'alt' && words !== '') entry.onScreen.push(words);
  }
  return texts;
}

/** Each slide's words, by slide id, lower case, for scenes' and banks' slides. */
export function slideSearchText(project: Project): Map<string, string> {
  const texts = slideTexts(project);
  return new Map(
    everySlide(project).map(({ slide }) => {
      const { onScreen, notes } = texts.get(slide.id)!;
      const words = [slide.title, ...onScreen, notes].filter((each) => each !== '');
      return [slide.id, words.join(' ').toLowerCase()];
    }),
  );
}
