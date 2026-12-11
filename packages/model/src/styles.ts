/**
 * Looks (docs/briefs/B39-named-styles.md): what an object's look is, and the changes that give
 * another object that look. The Format Painter and named styles share them.
 */
import { STYLE_STATES } from './schema';
import type {
  Appearance,
  LookPart,
  ObjectState,
  RichText,
  SceneObject,
  StyleLook,
  StyledKind,
} from './schema';
import { applyTextLook, textLookOf } from './text-look';
import { BUILT_IN_STATE_NAMES } from './states';

/** An object's look, or null for a kind that has none to copy. */
export function lookOf(object: SceneObject): StyleLook | null {
  switch (object.type) {
    case 'shape':
      return {
        appearance: structuredCopy(object.props.appearance),
        padding: structuredCopy(object.props.padding),
        margin: structuredCopy(object.props.margin),
        verticalAlign: object.props.verticalAlign,
        ...textPart(object.props.text),
        ...stateLooks(object),
      };
    case 'button':
      return {
        appearance: structuredCopy(object.props.appearance),
        cornerRadius: object.props.cornerRadius,
        padding: structuredCopy(object.props.padding),
        margin: structuredCopy(object.props.margin),
        verticalAlign: object.props.verticalAlign,
        ...textPart(object.props.text),
        ...stateLooks(object),
      };
    case 'image':
      return { opacity: object.props.opacity };
    case 'text':
      return {
        autofit: object.props.autofit,
        padding: structuredCopy(object.props.padding),
        margin: structuredCopy(object.props.margin),
        verticalAlign: object.props.verticalAlign,
        ...textPart(object.props.text),
      };
    default:
      return null;
  }
}

/** The look of an object's words, when it has any (format 52). */
function textPart(text: RichText | null): Pick<StyleLook, 'text'> {
  const look = text ? textLookOf(text) : null;
  return look ? { text: look } : {};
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
  const props: Record<string, unknown> = {};
  if ((object.type === 'shape' || object.type === 'button') && look.appearance) {
    props['appearance'] = structuredCopy(look.appearance);
    if (object.type === 'button' && look.cornerRadius !== undefined) {
      props['cornerRadius'] = look.cornerRadius;
    }
  }
  if (object.type === 'shape' || object.type === 'button') {
    if (look.padding !== undefined) props['padding'] = structuredCopy(look.padding);
    if (look.margin !== undefined) props['margin'] = structuredCopy(look.margin);
    if (look.verticalAlign !== undefined) props['verticalAlign'] = look.verticalAlign;
  }
  if (object.type === 'image' && look.opacity !== undefined) return { opacity: look.opacity };
  if (object.type === 'text') {
    if (look.autofit !== undefined) {
      props['autofit'] = look.autofit;
      if (look.padding !== undefined) props['padding'] = structuredCopy(look.padding);
      if (look.margin !== undefined) props['margin'] = structuredCopy(look.margin);
      if (look.verticalAlign !== undefined) props['verticalAlign'] = look.verticalAlign;
    }
  }
  if (look.text && carriesText(object)) {
    const text = applyTextLook(object.props.text, look.text);
    if (text !== null && JSON.stringify(text) !== JSON.stringify(object.props.text)) {
      props['text'] = text;
    }
  }
  return Object.keys(props).length > 0 ? props : null;
}

/** Whether the kind holds words a text look can change. */
function carriesText(
  object: SceneObject,
): object is Extract<SceneObject, { type: 'shape' | 'button' | 'text' }> {
  return object.type === 'shape' || object.type === 'button' || object.type === 'text';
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
  if (object.type === 'text' || object.type === 'shape' || object.type === 'button') {
    if (object.type === 'text' && 'autofit' in props && props['autofit'] !== object.props.autofit)
      changed.push('autofit');
    if ('padding' in props && !same(props['padding'], object.props.padding))
      changed.push('padding');
    if ('margin' in props && !same(props['margin'], object.props.margin)) changed.push('margin');
    if ('verticalAlign' in props && props['verticalAlign'] !== object.props.verticalAlign)
      changed.push('verticalAlign');
  }
  if (carriesText(object) && 'text' in props) {
    const before = textLookOf(object.props.text);
    const after = textLookOf(props['text'] as RichText | null);
    if (JSON.stringify(before) !== JSON.stringify(after)) changed.push('text');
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
  const props: Record<string, unknown> = {};
  if ((object.type === 'shape' || object.type === 'button') && look.appearance) {
    const appearance = structuredCopy(object.props.appearance) as Record<string, unknown>;
    for (const [part, key] of APPEARANCE_PARTS) {
      if (kept.has(part)) continue;
      const value = look.appearance[key];
      appearance[key] = value === undefined ? null : structuredCopy(value);
    }
    props['appearance'] = appearance;
    if (object.type === 'button' && look.cornerRadius !== undefined && !kept.has('cornerRadius')) {
      props['cornerRadius'] = look.cornerRadius;
    }
  }
  if (object.type === 'image' && look.opacity !== undefined) {
    if (!kept.has('opacity')) props['opacity'] = look.opacity;
  }
  if (object.type === 'text' || object.type === 'shape' || object.type === 'button') {
    if (object.type === 'text' && !kept.has('autofit') && look.autofit !== undefined)
      props['autofit'] = look.autofit;
    if (!kept.has('padding') && look.padding !== undefined)
      props['padding'] = structuredCopy(look.padding);
    if (!kept.has('margin') && look.margin !== undefined)
      props['margin'] = structuredCopy(look.margin);
    if (
      (object.type !== 'text' || look.autofit !== undefined) &&
      !kept.has('verticalAlign') &&
      look.verticalAlign !== undefined
    )
      props['verticalAlign'] = look.verticalAlign;
  }
  if (look.text && carriesText(object) && !kept.has('text')) {
    const text = applyTextLook(object.props.text, look.text);
    if (text !== null && JSON.stringify(text) !== JSON.stringify(object.props.text)) {
      props['text'] = text;
    }
  }
  return Object.keys(props).length > 0 ? props : null;
}

/**
 * How an object looks in the states a style can hold (B60): each such state that changes its
 * fill, line, shadow or opacity. Nothing when none does, so a style without states stays as
 * B39 and B57 made it.
 */
function stateLooks(object: SceneObject): Pick<StyleLook, 'states'> {
  const states: NonNullable<StyleLook['states']> = {};
  for (const id of STYLE_STATES) {
    const appearance = object.states.find((each) => each.id === id)?.overrides.appearance;
    if (appearance && Object.keys(appearance).length > 0) states[id] = structuredCopy(appearance);
  }
  return Object.keys(states).length > 0 ? { states } : {};
}

/**
 * The states that give `object` a style's state looks (B60), or null when nothing changes: each
 * state of the style, but those the object keeps as its own, is added or has its fill, line,
 * shadow and opacity set to the style's; whatever else the state changes (its size, text or
 * picture) stays. States the style does not have are left as they are.
 */
export function styledStates(
  object: SceneObject,
  look: StyleLook,
  own: readonly LookPart[] = [],
): ObjectState[] | null {
  if ((object.type !== 'shape' && object.type !== 'button') || !look.states) return null;
  const kept = new Set(own);
  const states = structuredCopy(object.states);
  let changed = false;
  for (const id of STYLE_STATES) {
    const wanted = look.states[id];
    if (!wanted || kept.has(id)) continue;
    const state = states.find((each) => each.id === id);
    if (!state) {
      states.push({
        id,
        name: BUILT_IN_STATE_NAMES[id] ?? id,
        overrides: { appearance: structuredCopy(wanted) },
      });
      changed = true;
    } else if (!same(state.overrides.appearance ?? {}, wanted)) {
      state.overrides.appearance = structuredCopy(wanted);
      changed = true;
    }
  }
  return changed ? states : null;
}

/** A plain copy: looks are data, with no functions or cycles. */
function structuredCopy<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}
