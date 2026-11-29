/**
 * Looks (docs/briefs/B39-named-styles.md): what an object's look is, and the changes that give
 * another object that look. The Format Painter and named styles share them.
 */
import type { SceneObject, StyleLook, StyledKind } from './schema';

/** An object's look, or null for a kind that has none to copy. */
export function lookOf(object: SceneObject): StyleLook | null {
  switch (object.type) {
    case 'shape':
      return { appearance: structuredCopy(object.props.appearance) };
    case 'button':
      return {
        appearance: structuredCopy(object.props.appearance),
        cornerRadius: object.props.cornerRadius,
      };
    case 'image':
      return { opacity: object.props.opacity };
    case 'text':
      return { autofit: object.props.autofit, padding: object.props.padding };
    default:
      return null;
  }
}

/** The kind of new object a look is for, by what it holds (a shape's look fits buttons too). */
export function kindsForLook(look: StyleLook): StyledKind[] {
  if (look.appearance)
    return look.cornerRadius === undefined ? ['shape', 'button'] : ['button', 'shape'];
  if (look.opacity !== undefined) return ['image'];
  if (look.autofit !== undefined) return ['text'];
  return [];
}

/** The `props` changes that give `object` this look, or null when nothing of it fits. */
export function changesForLook(
  object: SceneObject,
  look: StyleLook,
): Record<string, unknown> | null {
  if ((object.type === 'shape' || object.type === 'button') && look.appearance) {
    const props: Record<string, unknown> = { appearance: structuredCopy(look.appearance) };
    if (object.type === 'button' && look.cornerRadius !== undefined) {
      props['cornerRadius'] = look.cornerRadius;
    }
    return props;
  }
  if (object.type === 'image' && look.opacity !== undefined) return { opacity: look.opacity };
  if (object.type === 'text' && look.autofit !== undefined) {
    return { autofit: look.autofit, padding: look.padding };
  }
  return null;
}

/** A plain copy: looks are data, with no functions or cycles. */
function structuredCopy<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}
