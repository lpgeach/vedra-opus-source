import { describe, expect, it } from 'vitest';
import {
  createBank,
  createEmptyProject,
  createLayer,
  createQuestionSlide,
  createSlide,
  createTextObject,
  plainRichText,
} from './index';
import { slideSearchText } from './slide-text';

/** Finding slides by their words (docs/briefs/B24-finding-things.md). */
describe('slideSearchText', () => {
  it('holds each slide’s title, its objects’ words on every layer, and its notes', () => {
    const project = createEmptyProject();
    const first = project.scenes[0]!.slides[0]!;
    first.title = 'Welcome';
    first.baseLayer.objects.push(createTextObject('Rockets and Satellites'));
    const popUp = createLayer('More');
    popUp.objects.push(createTextObject('Orbit facts'));
    first.layers.push(popUp);
    first.notes = plainRichText('Say hello warmly');
    const second = createSlide('Second');
    project.scenes[0]!.slides.push(second);

    const text = slideSearchText(project);
    expect(text.get(first.id)).toContain('welcome');
    expect(text.get(first.id)).toContain('rockets and satellites');
    expect(text.get(first.id)).toContain('orbit facts');
    expect(text.get(first.id)).toContain('say hello warmly');
    expect(text.get(second.id)).toBe('second');
  });

  it('includes question slides in the banks', () => {
    const project = createEmptyProject();
    const bank = createBank('Bank', project.stage);
    project.banks.push(bank);
    project.scenes[0]!.slides.push(createQuestionSlide('trueFalse', project.stage));
    const text = slideSearchText(project);
    expect(text.has(bank.slides[0]!.id)).toBe(true);
    expect(text.size).toBe(3);
  });
});
