import { describe, expect, it } from 'vitest';
import { createEmptyProject, createTextObject, migrateToCurrent, parseProject } from './index';

/** Text boxes read as headings: format 44 (docs/briefs/B40-slide-accessibility.md). */
describe('headings in the saved format', () => {
  it('keeps a level of 1 to 3, or none, and refuses others', () => {
    const project = createEmptyProject();
    const text = createTextObject('Welcome');
    project.scenes[0]!.slides[0]!.baseLayer.objects.push(text);
    for (const heading of [null, 1, 2, 3] as const) {
      text.props.heading = heading;
      expect(() => parseProject(JSON.parse(JSON.stringify(project)))).not.toThrow();
    }
    (text.props as { heading: unknown }).heading = 4;
    expect(() => parseProject(JSON.parse(JSON.stringify(project)))).toThrow();
  });

  it('an older project’s text boxes are body text (migration 43 to 44)', () => {
    const project = createEmptyProject();
    project.scenes[0]!.slides[0]!.baseLayer.objects.push(createTextObject('Old'));
    const old = JSON.parse(JSON.stringify({ ...project, formatVersion: 43 })) as {
      scenes: { slides: { baseLayer: { objects: { props: Record<string, unknown> }[] } }[] }[];
    };
    delete old.scenes[0]!.slides[0]!.baseLayer.objects[0]!.props['heading'];
    const migrated = parseProject(migrateToCurrent(old));
    const text = migrated.scenes[0]!.slides[0]!.baseLayer.objects[0]!;
    expect(text.type === 'text' && text.props.heading).toBeNull();
  });
});
