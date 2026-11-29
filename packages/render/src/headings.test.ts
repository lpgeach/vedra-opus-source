import { createEmptyProject, createTextObject } from '@vedraopus/model';
import { describe, expect, it } from 'vitest';
import { createRenderContext, renderObject, toMarkup } from './index';

/** A text box read as a heading (docs/briefs/B40-slide-accessibility.md). */
const context = () => createRenderContext(createEmptyProject(), { assetUrl: (hash) => hash });

describe('a text box read as a heading', () => {
  it('is drawn with the heading role and its level; body text has neither', () => {
    const title = createTextObject('Welcome');
    title.props.heading = 2;
    const markup = toMarkup(renderObject(title, context()));
    expect(markup).toContain('role="heading"');
    expect(markup).toContain('aria-level="2"');
    expect(markup).toContain('Welcome');
    const body = toMarkup(renderObject(createTextObject('Words'), context()));
    expect(body).not.toContain('role="heading"');
  });
});
