import {
  BUILT_IN_STATE_NAMES,
  createId,
  kindsForLook,
  lookOf,
  styledChanges,
  STYLE_STATES,
} from '@vedraopus/model';
import type { Style, StyledKind } from '@vedraopus/model';
import { useState } from 'react';
import { editedSlide, editor, selectedObjects, useEditor } from '../project-store';
import { takeFocus } from './dialog-focus';
import { MenuPanel } from './MenuPanel';
import { Group } from './ribbon-parts';
import { Icon } from './icons';

const FOR_NEW: Record<StyledKind, string> = {
  shape: 'New Shapes',
  button: 'New Buttons',
  text: 'New Text Boxes',
  image: 'New Pictures',
};

/** A small picture of a style: its fill, line and corners, or a mark for a text box's or picture's. */
function Sample({ style }: { style: Style }) {
  const { appearance, cornerRadius } = style.look;
  const fill = appearance?.fill;
  const colour =
    fill && fill.kind === 'solid' && typeof fill.color === 'string' ? fill.color : undefined;
  const line = appearance?.stroke;
  return (
    <span
      className="style-sample"
      aria-hidden="true"
      style={{
        background: colour ?? 'var(--hover)',
        borderColor: line && typeof line.color === 'string' ? line.color : 'var(--border)',
        borderRadius: cornerRadius ? Math.min(cornerRadius, 6) : 2,
        opacity: appearance?.opacity ?? style.look.opacity ?? 1,
      }}
    >
      {style.look.autofit !== undefined ? 'Aa' : ''}
    </span>
  );
}

/** The states a style gives its objects (B60), for its button's tooltip: ", with Hover and Down". */
function withStates(style: Style): string {
  const names = STYLE_STATES.filter((id) => style.look.states?.[id]).map(
    (id) => BUILT_IN_STATE_NAMES[id] ?? id,
  );
  if (names.length === 0) return '';
  const last = names.pop()!;
  return `, with ${names.length > 0 ? `${names.join(', ')} and ${last}` : last}`;
}

/** Ask for a style's name: to save the selection's look, or to rename one. */
function NameDialog({
  title,
  initial,
  onDone,
}: {
  title: string;
  initial: string;
  onDone: (name: string | null) => void;
}) {
  const [name, setName] = useState(initial);
  return (
    <div className="dialog-backdrop" role="presentation">
      <form
        className="dialog"
        role="dialog"
        aria-label={title}
        data-testid="style-name-dialog"
        onSubmit={(event) => {
          event.preventDefault();
          if (name.trim()) onDone(name.trim());
        }}
        onKeyDown={(event) => {
          if (event.key === 'Escape') onDone(null);
        }}
      >
        <h2>{title}</h2>
        <label className="field">
          <span>Name</span>
          <input
            ref={takeFocus}
            value={name}
            maxLength={100}
            onChange={(event) => setName(event.target.value)}
          />
        </label>
        <div className="dialog-actions">
          <button type="button" onClick={() => onDone(null)}>
            Cancel
          </button>
          <button type="submit" className="primary" disabled={!name.trim()}>
            Save
          </button>
        </div>
      </form>
    </div>
  );
}

/**
 * Home → Styles (docs/briefs/B39-named-styles.md): the course's named looks. Choosing one gives
 * the selected objects it fits that look; Save as Style… names the selection's look; each
 * style's menu chooses it for new objects, renames or deletes it.
 */
export function StylesGroup() {
  const { open, view, selectedSlideId, masterTargetId, selection } = useEditor();
  const [naming, setNaming] = useState<{ styleId: string | null } | null>(null);
  const [menu, setMenu] = useState<{ style: Style; at: { x: number; y: number } } | null>(null);
  if (!open) return null;
  const { styles, defaultStyles } = open.project;
  const current = editedSlide(open.project, view, selectedSlideId, masterTargetId);
  const selected = selectedObjects(current?.slide, selection);
  const source = selected.length === 1 ? lookOf(selected[0]!) : null;
  // Linked (B57): an object given a style follows it, so changing the style changes it.
  const link = (objects: typeof selected, style: Style, label: string) => {
    const fitting = objects
      .map((object) => ({ object, props: styledChanges(object, style.look) }))
      .filter((each) => each.props !== null);
    if (fitting.length === 0) return;
    editor.beginGesture(label);
    try {
      for (const { object, props } of fitting) {
        open.history.execute('object.update', {
          objectId: object.id,
          changes: { props: props!, style: { id: style.id, own: [] } },
        });
      }
    } finally {
      editor.commitGesture();
    }
  };
  const apply = (style: Style) => link(selected, style, 'Apply style');
  const following = (style: Style) => selected.filter((object) => object.style?.id === style.id);
  // The one selected object's style, and whether it changed any of it by hand.
  const only = selected.length === 1 ? selected[0]! : null;
  const ownStyle = only?.style ? styles.find((each) => each.id === only.style!.id) : undefined;
  const changedByHand = (only?.style?.own.length ?? 0) > 0;
  const usedFor = (style: Style) =>
    (Object.entries(defaultStyles) as [StyledKind, string | null][])
      .filter(([, id]) => id === style.id)
      .map(([kind]) => kind);
  return (
    <Group label="Styles" icon="palette">
      <div className="styles-row" role="group" aria-label="Styles" data-testid="styles">
        {styles.map((style) => {
          const defaults = usedFor(style);
          return (
            <span key={style.id} className="style-chip">
              <button
                className="style-apply"
                aria-pressed={ownStyle?.id === style.id}
                title={
                  ownStyle?.id === style.id
                    ? changedByHand
                      ? `The selection follows ${style.name}, with changes of its own`
                      : `The selection follows ${style.name}`
                    : defaults.length > 0
                      ? `${style.name}${withStates(style)}: used for ${defaults.map((kind) => FOR_NEW[kind].toLowerCase()).join(', ')}`
                      : `${style.name}${withStates(style)}`
                }
                aria-describedby={defaults.length > 0 ? `default-${style.id}` : undefined}
                onClick={() => apply(style)}
              >
                <Sample style={style} />
                <span>{style.name}</span>
                {ownStyle?.id === style.id && changedByHand && (
                  <span className="style-changed" data-testid="style-changed" aria-hidden="true">
                    + changes
                  </span>
                )}
                {defaults.length > 0 && (
                  <span className="style-default" aria-hidden="true">
                    ★
                  </span>
                )}
              </button>
              {/* Beside the button, so it describes it without joining its name. */}
              {defaults.length > 0 && (
                <span className="visually-hidden" id={`default-${style.id}`}>
                  used for new objects
                </span>
              )}
              <button
                className="style-more"
                aria-label={`${style.name} options`}
                aria-haspopup="menu"
                onClick={(event) => {
                  const box = event.currentTarget.getBoundingClientRect();
                  setMenu({ style, at: { x: Math.round(box.left), y: Math.round(box.bottom) } });
                }}
              >
                ▾
              </button>
            </span>
          );
        })}
        <button
          className="ribbon-button style-save"
          // Alone in its column, so large, its name under its icon (B49).
          aria-label="Save as Style…"
          disabled={!source}
          title={
            source
              ? 'Save the selected object’s look as a style'
              : 'Select one object to save its look'
          }
          onClick={() => setNaming({ styleId: null })}
        >
          <Icon name="plus" size={20} />
          <span>Save as Style</span>
        </button>
      </div>
      {menu && (
        <MenuPanel
          at={menu.at}
          label={`${menu.style.name} options`}
          testId="style-menu"
          onClose={() => setMenu(null)}
          entries={[
            ...kindsForLook(menu.style.look).map((kind) => {
              const using = defaultStyles[kind] === menu.style.id;
              return {
                label: using ? `Stop Using for ${FOR_NEW[kind]}` : `Use for ${FOR_NEW[kind]}`,
                onChoose: () =>
                  open.history.execute('style.setDefault', {
                    kind,
                    styleId: using ? null : menu.style.id,
                  }),
              };
            }),
            null,
            // Linked styles (B57).
            {
              label: 'Update from Selection',
              enabled:
                source !== null &&
                kindsForLook(source).some((kind) => kindsForLook(menu.style.look).includes(kind)),
              onChoose: () => {
                editor.beginGesture('Update style');
                try {
                  open.history.execute('style.update', { styleId: menu.style.id, look: source! });
                  // The selection is the style now, nothing of it its own.
                  open.history.execute('object.update', {
                    objectId: selected[0]!.id,
                    changes: { style: { id: menu.style.id, own: [] } },
                  });
                } finally {
                  editor.commitGesture();
                }
              },
            },
            {
              label: 'Reset Selection to Style',
              enabled: following(menu.style).length > 0,
              onChoose: () => link(following(menu.style), menu.style, 'Reset to style'),
            },
            {
              label: 'Detach Selection',
              enabled: following(menu.style).length > 0,
              onChoose: () => {
                editor.beginGesture('Detach from style');
                try {
                  for (const object of following(menu.style)) {
                    open.history.execute('object.update', {
                      objectId: object.id,
                      changes: { style: null },
                    });
                  }
                } finally {
                  editor.commitGesture();
                }
              },
            },
            null,
            { label: 'Rename…', onChoose: () => setNaming({ styleId: menu.style.id }) },
            {
              label: 'Delete',
              onChoose: () => open.history.execute('style.remove', { styleId: menu.style.id }),
            },
          ]}
        />
      )}
      {naming && (
        <NameDialog
          title={naming.styleId ? 'Rename Style' : 'Save as Style'}
          initial={
            naming.styleId
              ? (styles.find((each) => each.id === naming.styleId)?.name ?? '')
              : `Style ${styles.length + 1}`
          }
          onDone={(name) => {
            if (name && naming.styleId) {
              open.history.execute('style.rename', { styleId: naming.styleId, name });
            } else if (name && source) {
              const id = createId('style');
              editor.beginGesture('Save as style');
              try {
                open.history.execute('style.add', { style: { id, name, look: source } });
                // The object it came from follows it (B57).
                open.history.execute('object.update', {
                  objectId: selected[0]!.id,
                  changes: { style: { id, own: [] } },
                });
              } finally {
                editor.commitGesture();
              }
            }
            setNaming(null);
          }}
        />
      )}
    </Group>
  );
}
