/**
 * Draws what @eloquent/render describes, with React. The render package
 * returns plain data so that it need not depend on React; this is the editor's
 * back end for it, alongside the package's own `toMarkup` and `toDom`.
 */
import type { SceneObject } from '@eloquent/model';
import { renderObject } from '@eloquent/render';
import type { RenderChild, RenderContext } from '@eloquent/render';
import { createElement, memo } from 'react';
import type { CSSProperties, ReactNode } from 'react';

/** `stroke-width` → `strokeWidth`, as React names attributes and styles. */
const camel = (name: string) =>
  name.replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase());

function attributeName(name: string): string {
  if (name === 'class') return 'className';
  // These two families keep their hyphens in React.
  if (name.startsWith('data-') || name.startsWith('aria-')) return name;
  return camel(name);
}

export function toReact(node: RenderChild, key?: string | number): ReactNode {
  if (typeof node === 'string') return node;
  const props: Record<string, unknown> = { key };
  for (const [name, value] of Object.entries(node.attrs)) props[attributeName(name)] = value;
  const style: Record<string, string> = {};
  for (const [property, value] of Object.entries(node.style)) style[camel(property)] = value;
  if (Object.keys(style).length > 0) props['style'] = style as CSSProperties;
  return createElement(
    node.tag,
    props,
    ...node.children.map((child, index) => toReact(child, index)),
  );
}

/**
 * One object on the stage. Projects are immutable, so an object that has not
 * changed is the same object as last time and React skips it: dragging one
 * shape does not redraw the others.
 */
export const ObjectView = memo(function ObjectView({
  object,
  context,
}: {
  object: SceneObject;
  context: RenderContext;
}) {
  return toReact(renderObject(object, context));
});
