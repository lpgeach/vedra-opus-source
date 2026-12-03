/**
 * Looks (docs/briefs/B39-named-styles.md): what an object's look is, and the changes that give
 * another object that look. The Format Painter and named styles share them.
 */
import type { Appearance, LookPart, SceneObject, StyleLook, StyledKind } from './schema';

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

const APPEARANCE_PARTS = [
  ['fill', 'fill'],
  ['stroke', 'stroke'],
  ['shadow', 'shadow'],
  ['appearanceOpacity', 'opacity'],
] as const satisfies readonly (readonly [LookPart, keyof Appearance])[];

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/**
 * The parts of its look a change to an object's `props` alters (B57): what a styled object then
 * keeps as its own when the style changes.
 */
export function lookPartsChanged(object: SceneObject, props: Record<string, unknown>): LookPart[] {
  const changed: LookPart[] = [];
  if ((object.type === 'shape' || object.type === 'button') && props['appearance']) {
    const wanted = props['appearance'] as Partial<Appearance>;
    for (const [part, key] of APPEARANCE_PARTS) {
      if (key in wanted && !same(wanted[key], object.props.appearance[key])) changed.push(part);
    }
  }
  if (
    object.type === 'button' &&
    'cornerRadius' in props &&
    props['cornerRadius'] !== object.props.cornerRadius
  ) {
    changed.push('cornerRadius');
  }
  if (object.type === 'image' && 'opacity' in props && props['opacity'] !== object.props.opacity) {
    changed.push('opacity');
  }
  if (object.type === 'text') {
    if ('autofit' in props && props['autofit'] !== object.props.autofit) changed.push('autofit');
    if ('padding' in props && props['padding'] !== object.props.padding) changed.push('padding');
  }
  return changed;
}

/**
 * The `props` changes that give `object` a style's look but for the parts it keeps as its own
 * (B57), or null when nothing of the look fits it.
 */
export function styledChanges(
  object: SceneObject,
  look: StyleLook,
  own: readonly LookPart[] = [],
): Record<string, unknown> | null {
  const kept = new Set(own);
  if ((object.type === 'shape' || object.type === 'button') && look.appearance) {
    const appearance = structuredCopy(object.props.appearance) as Record<string, unknown>;
    for (const [part, key] of APPEARANCE_PARTS) {
      if (kept.has(part)) continue;
      const value = look.appearance[key];
      appearance[key] = value === undefined ? null : structuredCopy(value);
    }
    const props: Record<string, unknown> = { appearance };
    if (object.type === 'button' && look.cornerRadius !== undefined && !kept.has('cornerRadius')) {
      props['cornerRadius'] = look.cornerRadius;
    }
    return props;
  }
  if (object.type === 'image' && look.opacity !== undefined) {
    return kept.has('opacity') ? {} : { opacity: look.opacity };
  }
  if (object.type === 'text' && look.autofit !== undefined) {
    const props: Record<string, unknown> = {};
    if (!kept.has('autofit')) props['autofit'] = look.autofit;
    if (!kept.has('padding') && look.padding !== undefined) props['padding'] = look.padding;
    return props;
  }
  return null;
}

/** A plain copy: looks are data, with no functions or cycles. */
function structuredCopy<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}
