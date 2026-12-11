import { describe, expect, it } from 'vitest';
import {
  changesForLook,
  createButtonObject,
  createEmptyProject,
  createHistory,
  createId,
  createShapeObject,
  createTextObject,
  kindsForLook,
  lookOf,
  lookPartsChanged,
  migrateToCurrent,
  parseProject,
} from './index';
import type { Style } from './index';

/** Named styles (docs/briefs/B39-named-styles.md). */

describe('looks', () => {
  it('copies a shape’s appearance onto a button and back, and a text box’s fitting', () => {
    const shape = createShapeObject({ kind: 'rect' });
    shape.props.appearance.opacity = 0.5;
    const look = lookOf(shape)!;
    expect(kindsForLook(look)).toEqual(['shape', 'button']);
    const button = createButtonObject();
    expect(changesForLook(button, look)).toEqual({
      appearance: shape.props.appearance,
      padding: 8,
      margin: 0,
      verticalAlign: 'middle',
    });
    const text = createTextObject('Hi');
    expect(changesForLook(text, look)).toBeNull();
    const textLook = { ...lookOf(text)!, padding: 20, margin: 4 };
    expect(changesForLook(createTextObject('Other'), textLook)).toEqual({
      autofit: 'none',
      padding: 20,
      margin: 4,
      verticalAlign: 'top',
    });
  });
});

describe('text formatting as a look (format 52)', () => {
  const formatted = (): ReturnType<typeof createTextObject> => {
    const object = createTextObject('Formatted');
    object.props.text = {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          attrs: { textAlign: 'center', spaceAfter: 8 },
          content: [
            {
              type: 'text',
              text: 'Formatted',
              marks: [
                { type: 'bold' },
                {
                  type: 'textStyle',
                  attrs: { fontFamily: 'heading', fontSize: '32px', color: '#112233' },
                },
              ],
            },
          ],
        },
      ],
    };
    return object;
  };

  it('reads the first run’s marks and the first paragraph’s alignment', () => {
    expect(lookOf(formatted())!.text).toEqual({
      bold: true,
      italic: false,
      underline: false,
      strike: false,
      fontFamily: 'heading',
      fontSize: '32px',
      color: '#112233',
      align: 'center',
      spaceAfter: 8,
    });
  });

  it('applies the font, size, colour and marks to all of another box’s text', () => {
    const target = createTextObject('Other');
    const changes = changesForLook(target, lookOf(formatted())!);
    const text = changes!['text'] as {
      content: {
        attrs?: Record<string, unknown>;
        content: { marks?: { type: string; attrs?: Record<string, unknown> }[] }[];
      }[];
    };
    expect(text.content[0]!.attrs).toEqual({ textAlign: 'center', spaceAfter: 8 });
    expect(text.content[0]!.content[0]!.marks).toEqual([
      { type: 'bold' },
      {
        type: 'textStyle',
        attrs: { fontFamily: 'heading', fontSize: '32px', color: '#112233' },
      },
    ]);
  });

  it('ignores a colour the text does not set, and keeps one an import stored as CSS', () => {
    const object = createTextObject('Plain');
    object.props.text = {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            {
              type: 'text',
              text: 'Plain',
              marks: [
                {
                  type: 'textStyle',
                  attrs: { fontFamily: null, fontSize: null, lineHeight: null, color: null },
                },
              ],
            },
          ],
        },
      ],
    };
    // Tiptap writes every text style attribute, so unset ones arrive as null.
    expect(lookOf(object)!.text).toEqual({
      bold: false,
      italic: false,
      underline: false,
      strike: false,
    });
    object.props.text = {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            {
              type: 'text',
              text: 'Plain',
              marks: [{ type: 'textStyle', attrs: { color: 'rgb(1, 2, 3)' } }],
            },
          ],
        },
      ],
    };
    expect(lookOf(object)!.text!.color).toBe('rgb(1, 2, 3)');
  });

  it('marks the text part as the object’s own only when its formatting changes, not its words', () => {
    const object = formatted();
    expect(
      lookPartsChanged(object, {
        text: {
          type: 'doc',
          content: [{ type: 'paragraph', content: [{ type: 'text', text: 'New words' }] }],
        },
      }),
    ).toContain('text');
    expect(
      lookPartsChanged(object, {
        text: {
          type: 'doc',
          content: [
            {
              type: 'paragraph',
              attrs: { textAlign: 'center', spaceAfter: 8 },
              content: [
                {
                  type: 'text',
                  text: 'New words',
                  marks: [
                    { type: 'bold' },
                    {
                      type: 'textStyle',
                      attrs: { fontFamily: 'heading', fontSize: '32px', color: '#112233' },
                    },
                  ],
                },
              ],
            },
          ],
        },
      }),
    ).not.toContain('text');
  });
});

describe('styles in the saved format', () => {
  const style = (name: string): Style => ({
    id: createId('style'),
    name,
    look: lookOf(createShapeObject({ kind: 'rect' }))!,
  });

  it('are added, renamed, chosen for new objects, and removed with their defaults, each undoable', () => {
    const history = createHistory(createEmptyProject(), { validate: true });
    const callout = style('Callout');
    history.execute('style.add', { style: callout });
    history.execute('style.rename', { styleId: callout.id, name: 'Note' });
    history.execute('style.setDefault', { kind: 'shape', styleId: callout.id });
    expect(history.project.styles[0]!.name).toBe('Note');
    expect(history.project.defaultStyles.shape).toBe(callout.id);
    history.execute('style.remove', { styleId: callout.id });
    expect(history.project.styles).toEqual([]);
    expect(history.project.defaultStyles.shape).toBeNull();
    history.undo();
    expect(history.project.defaultStyles.shape).toBe(callout.id);
    expect(() =>
      history.execute('style.setDefault', { kind: 'text', styleId: 'style_none' }),
    ).toThrow();
    expect(() => history.execute('style.rename', { styleId: callout.id, name: '  ' })).toThrow();
  });

  it('refuse a default naming a style the course does not have', () => {
    const project = createEmptyProject();
    project.defaultStyles.shape = 'style_missing';
    expect(() => parseProject(JSON.parse(JSON.stringify(project)))).toThrow(/no style/);
  });

  it('an older project has none (migration 44 to 45)', () => {
    const old = JSON.parse(
      JSON.stringify({ ...createEmptyProject(), formatVersion: 44 }),
    ) as Record<string, unknown>;
    delete old['styles'];
    delete old['defaultStyles'];
    const migrated = parseProject(migrateToCurrent(old));
    expect(migrated.styles).toEqual([]);
    expect(migrated.defaultStyles).toEqual({ shape: null, button: null, text: null, image: null });
  });
});
