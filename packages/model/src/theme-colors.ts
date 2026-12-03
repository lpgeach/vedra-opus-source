import type { Appearance, ObjectState, SceneObject, Theme, ThemeColorSlot } from './schema';

/**
 * Named theme colours (B56, a tester's suggestion: "let users name and assign theme colors").
 */

/** A slot as the app calls it before the author names it: "accent1" as "Accent 1". */
export function themeSlotLabel(slot: string): string {
  const named = slot.replace(/([a-z])(\d+)$/i, '$1 $2');
  return named.charAt(0).toUpperCase() + named.slice(1);
}

/** A theme colour's name: the author's, or its slot's. */
export function themeColorName(theme: Pick<Theme, 'names'>, slot: string): string {
  return theme.names?.[slot as ThemeColorSlot] ?? themeSlotLabel(slot);
}

/**
 * A new object in the theme's colours for its kind (B56): a shape's or button's fill, and a
 * button's Hover state. Objects of other kinds, and kinds the theme gives no colour, as they are.
 */
export function withThemeUses(object: SceneObject, theme: Pick<Theme, 'uses'>): SceneObject {
  const uses = theme.uses ?? {};
  if (object.type !== 'shape' && object.type !== 'button') return object;
  const fillOf = (slot: ThemeColorSlot): Appearance['fill'] => ({
    kind: 'solid',
    color: { theme: slot },
  });
  const fill = object.type === 'shape' ? uses.shape : uses.button;
  let next: SceneObject = fill
    ? ({
        ...object,
        props: { ...object.props, appearance: { ...object.props.appearance, fill: fillOf(fill) } },
      } as SceneObject)
    : object;
  const hover = object.type === 'button' ? uses.buttonHover : undefined;
  if (hover && !next.states.some((state) => state.id === 'hover')) {
    const state: ObjectState = {
      id: 'hover',
      name: 'Hover',
      overrides: { appearance: { fill: fillOf(hover) } },
    };
    next = { ...next, states: [...next.states, state] };
  }
  return next;
}
