import { describe, expect, it } from 'vitest';
import {
  createButtonObject,
  createEmptyProject,
  createHistory,
  createShapeObject,
  createTextObject,
  parseProject,
  themeColorName,
  themeSlotLabel,
  withThemeUses,
} from './index';

/** Named theme colours (B56). */

describe('named theme colours', () => {
  it('calls a colour by its name, or by its slot', () => {
    expect(themeSlotLabel('accent1')).toBe('Accent 1');
    expect(themeSlotLabel('background')).toBe('Background');
    expect(themeColorName({ names: { accent1: 'Primary button' } }, 'accent1')).toBe(
      'Primary button',
    );
    expect(themeColorName({ names: { accent1: 'Primary button' } }, 'accent2')).toBe('Accent 2');
    expect(themeColorName({}, 'text')).toBe('Text');
  });

  it("starts new shapes and buttons in the theme's colours for them, as theme references", () => {
    const theme = {
      uses: { shape: 'accent3', button: 'accent1', buttonHover: 'accent2' },
    } as const;
    const shape = withThemeUses(createShapeObject({ kind: 'rect' }), theme);
    expect(shape.type === 'shape' && shape.props.appearance.fill).toEqual({
      kind: 'solid',
      color: { theme: 'accent3' },
    });
    const button = withThemeUses(createButtonObject(), theme);
    expect(button.type === 'button' && button.props.appearance.fill).toEqual({
      kind: 'solid',
      color: { theme: 'accent1' },
    });
    expect(button.states.find((state) => state.id === 'hover')?.overrides).toEqual({
      appearance: { fill: { kind: 'solid', color: { theme: 'accent2' } } },
    });
    // Not twice; and nothing for other kinds, or without uses.
    expect(
      withThemeUses(button, theme).states.filter((state) => state.id === 'hover'),
    ).toHaveLength(1);
    const text = createTextObject('Words');
    expect(withThemeUses(text, theme)).toBe(text);
    const plain = createShapeObject({ kind: 'rect' });
    expect(withThemeUses(plain, {})).toBe(plain);
  });

  it('keeps names and uses in the theme, as one undoable change, and checks them', () => {
    const history = createHistory(createEmptyProject());
    history.execute('project.updateTheme', {
      names: { accent1: 'Primary button' },
      uses: { button: 'accent1' },
    });
    expect(history.project.theme.names).toEqual({ accent1: 'Primary button' });
    expect(history.project.theme.uses).toEqual({ button: 'accent1' });
    history.execute('project.updateTheme', { names: {}, uses: {} });
    expect(history.project.theme.names).toBeUndefined();
    history.undo();
    expect(history.project.theme.uses).toEqual({ button: 'accent1' });

    expect(() => history.execute('project.updateTheme', { names: { accent1: '   ' } })).toThrow();
    const saved = { ...createEmptyProject() };
    saved.theme = { ...saved.theme, names: { accent9: 'No such' } as never };
    expect(() => parseProject(saved)).toThrow();
  });
});
