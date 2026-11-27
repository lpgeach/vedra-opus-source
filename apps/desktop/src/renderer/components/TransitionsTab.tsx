import {
  allSlides,
  createTransition,
  transitionDirections,
  transitionKinds,
} from '@vedraopus/model';
import type { Transition, TransitionDirection, TransitionKind } from '@vedraopus/model';
import { useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { previewTransition } from '../stage/transition-preview';
import { editedSlide, editor, useEditor } from '../project-store';
import { NumericInput } from './NumericInput';
import { Command, Group } from './ribbon-parts';
import { TransitionPicture } from './TransitionPicture';

const KIND_NAMES: Record<TransitionKind, string> = {
  fade: 'Fade',
  push: 'Push',
  cover: 'Cover',
  uncover: 'Uncover',
  wipe: 'Wipe',
  split: 'Split',
  iris: 'Iris',
  zoom: 'Zoom',
};
const DIRECTION_NAMES: Record<TransitionDirection, string> = {
  right: 'From the right',
  left: 'From the left',
  bottom: 'From below',
  top: 'From above',
  horizontal: 'Horizontal',
  vertical: 'Vertical',
};
/** For an uncover, the direction is where the old slide goes. */
const UNCOVER_NAMES: Partial<Record<TransitionDirection, string>> = {
  right: 'To the right',
  left: 'To the left',
  bottom: 'Downwards',
  top: 'Upwards',
};

/** The gallery's choices, in order: none first. */
const CHOICES: readonly (TransitionKind | null)[] = [null, ...transitionKinds];

/**
 * A new transition of `kind`, keeping the duration, and the direction when the new kind
 * takes it (Push from the left becomes Cover from the left).
 */
function changeKind(previous: Transition | null, kind: TransitionKind): Transition {
  const next = createTransition(kind, previous?.duration ?? 0.5);
  const allowed: readonly string[] = transitionDirections[kind];
  return previous?.direction && allowed.includes(previous.direction)
    ? { ...next, direction: previous.direction as TransitionDirection }
    : next;
}

/**
 * The transitions as a gallery (B27): one tile each, with a picture that plays it while the
 * pointer or the keyboard is on it. A radio group: arrow keys move through it and choose.
 */
function Gallery({
  title,
  transition,
  onChange,
}: {
  title: string;
  transition: Transition | null;
  onChange: (next: Transition | null, label: string) => void;
}) {
  const [showing, setShowing] = useState<TransitionKind | 'none' | null>(null);
  const tiles = useRef<(HTMLButtonElement | null)[]>([]);
  const chosen = transition?.kind ?? null;
  const choose = (kind: TransitionKind | null) => {
    if (kind === chosen) return;
    onChange(
      kind === null ? null : changeKind(transition, kind),
      kind === null ? 'Remove transition' : 'Change transition',
    );
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const at = CHOICES.indexOf(chosen);
    const step: Record<string, number> = {
      ArrowRight: 1,
      ArrowDown: 1,
      ArrowLeft: -1,
      ArrowUp: -1,
    };
    let next: number | null = null;
    if (event.key in step) next = (at + step[event.key]! + CHOICES.length) % CHOICES.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = CHOICES.length - 1;
    if (next === null) return;
    event.preventDefault();
    choose(CHOICES[next]!);
    tiles.current[next]?.focus();
  };
  return (
    <div
      className="transition-gallery"
      role="radiogroup"
      aria-label={title}
      onKeyDown={onKeyDown}
      data-testid="transition-gallery"
    >
      {CHOICES.map((kind, index) => {
        const key = kind ?? 'none';
        const checked = kind === chosen;
        return (
          <button
            key={key}
            ref={(element) => {
              tiles.current[index] = element;
            }}
            type="button"
            role="radio"
            aria-checked={checked}
            tabIndex={checked ? 0 : -1}
            className="transition-tile"
            title={kind ? `${KIND_NAMES[kind]}: point at it to see it` : 'No transition'}
            onClick={() => choose(kind)}
            onPointerEnter={() => setShowing(key)}
            onPointerLeave={() => setShowing(null)}
            onFocus={() => setShowing(key)}
            onBlur={() => setShowing(null)}
          >
            <TransitionPicture
              transition={
                kind === null ? null : checked && transition ? transition : createTransition(kind)
              }
              playing={showing === key}
            />
            <span>{kind ? KIND_NAMES[kind] : 'None'}</span>
          </button>
        );
      })}
    </div>
  );
}

/** The direction of the chosen transition, for those that have one. */
function EffectOptions({
  title,
  transition,
  onChange,
}: {
  title: string;
  transition: Transition | null;
  onChange: (next: Transition | null, label: string) => void;
}) {
  const directions: readonly TransitionDirection[] = transition
    ? transitionDirections[transition.kind]
    : [];
  return (
    <div className="anim-fields">
      <span className="ribbon-unit">Direction</span>
      <select
        className="ribbon-select"
        aria-label={`${title} direction`}
        disabled={!transition || directions.length === 0}
        value={transition?.direction ?? ''}
        onChange={(event) =>
          transition &&
          onChange(
            { ...transition, direction: event.target.value as TransitionDirection },
            'Change transition direction',
          )
        }
      >
        {directions.length === 0 && <option value="">None</option>}
        {transition &&
          directions.map((direction) => (
            <option key={direction} value={direction}>
              {(transition.kind === 'uncover' && UNCOVER_NAMES[direction]) ||
                DIRECTION_NAMES[direction]}
            </option>
          ))}
      </select>
    </div>
  );
}

/** The Transitions ribbon tab (docs/briefs/P6.6-transitions.md; the gallery, B27). */
export function TransitionsTab() {
  const { open, view, selectedSlideId, masterTargetId } = useEditor();
  const current = open
    ? editedSlide(open.history.project, view, selectedSlideId, masterTargetId)
    : undefined;
  const slide =
    open && current && !current.isMaster
      ? allSlides(open.history.project).find((each) => each.slide.id === current.slide.id)?.slide
      : undefined;
  if (!open || !current || !slide) {
    return (
      <Group label="Transition">
        <p className="ribbon-hint" data-testid="transitions-hint">
          {current?.isMaster
            ? 'Transitions play between slides, not on masters and layouts.'
            : 'Choose a slide to give it a transition.'}
        </p>
      </Group>
    );
  }
  const { history } = open;
  // While a layer is being edited, the tab sets that layer's transition; otherwise the slide's.
  const layer = current.layerId ? slide.layers.find((each) => each.id === current.layerId) : null;
  const inOneStep = (label: string, run: () => void) => {
    editor.beginGesture(label);
    try {
      run();
    } finally {
      editor.commitGesture();
    }
  };
  const title = layer ? 'Layer transition' : 'Slide transition';
  const transition = layer ? layer.properties.transition : slide.properties.transition;
  const onChange = (next: Transition | null, label: string) =>
    inOneStep(label, () =>
      layer
        ? history.execute('layer.setProperties', {
            layerId: layer.id,
            properties: { transition: next },
          })
        : history.execute('slide.setProperties', {
            slideId: slide.id,
            properties: { transition: next },
          }),
    );

  return (
    <>
      <Group label="Preview">
        <Command
          icon="play"
          label="Preview"
          title={
            layer
              ? `Play ${layer.name}'s transition on the stage`
              : 'Play the transition on the stage'
          }
          onClick={transition ? () => previewTransition(layer ? 'layer' : 'slide') : undefined}
        />
      </Group>
      <Group label={layer ? `Transition to ${layer.name}` : 'Transition to This Slide'}>
        <Gallery title={title} transition={transition} onChange={onChange} />
      </Group>
      <Group label="Effect Options">
        <EffectOptions title={title} transition={transition} onChange={onChange} />
      </Group>
      <Group label="Timing">
        <div className="anim-fields">
          <div className="anim-row">
            <span className="ribbon-unit">Duration</span>
            <NumericInput
              className="ribbon-input ribbon-number"
              aria-label={`${title} duration`}
              title="Seconds"
              value={transition ? String(transition.duration) : ''}
              disabled={!transition}
              min={0.1}
              max={5}
              undoLabel="Change transition duration"
              onValue={(n) =>
                transition &&
                n !== null &&
                onChange({ ...transition, duration: n }, 'Change transition duration')
              }
            />
            <span className="ribbon-unit">s</span>
          </div>
          {!layer && (
            <button
              type="button"
              className="ribbon-button compact"
              onClick={() =>
                inOneStep('Apply transition to all slides', () => {
                  for (const { slide: each } of allSlides(history.project)) {
                    history.execute('slide.setProperties', {
                      slideId: each.id,
                      properties: { transition: slide.properties.transition },
                    });
                  }
                })
              }
            >
              Apply to All Slides
            </button>
          )}
        </div>
      </Group>
    </>
  );
}
