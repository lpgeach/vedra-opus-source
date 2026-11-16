import type { ObjectChanges, Project, SceneObject } from '@eloquent/model';
import { createRenderContext, measureGrowHeight, renderObject, toDom } from '@eloquent/render';

/**
 * A text box set to "grow box to fit" must be tall enough for its text however
 * the text came to change: typed on the stage, or restyled from the ribbon or a
 * panel while the box is only selected. Given a change about to be made to
 * `object`, this returns the height the box then needs, or null when the
 * change does not call for one (not such a box, nothing relevant changed, or
 * it already fits). Like the on-stage editor, it only ever grows the box.
 */
export function heightToGrowTo(
  project: Project,
  object: SceneObject,
  changes: ObjectChanges,
): number | null {
  if (object.type !== 'text') return null;
  const props = { ...object.props, ...changes.props } as typeof object.props;
  if (props.autofit !== 'growShape') return null;
  const frame = { ...object.frame, ...changes.frame };
  const touchesText =
    changes.props !== undefined &&
    ('text' in changes.props || 'padding' in changes.props || 'autofit' in changes.props);
  const narrower = frame.width !== object.frame.width;
  if (!touchesText && !narrower) return null;

  // Draw the box as it will be, out of sight, and measure its text.
  const host = document.createElement('div');
  host.style.cssText = 'position:absolute;left:-100000px;top:0;visibility:hidden;';
  document.body.append(host);
  try {
    const context = createRenderContext(project, { assetUrl: () => undefined, idPrefix: 'grow-' });
    const drawn = toDom(renderObject({ ...object, frame, props }, context), document);
    host.append(drawn);
    const block = drawn.querySelector<HTMLElement>('.elo-text');
    const needed = block ? measureGrowHeight(block, props.padding, frame.height) : null;
    return needed !== null && needed > frame.height ? needed : null;
  } finally {
    host.remove();
  }
}
