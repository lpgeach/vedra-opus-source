import { createEngine } from '@eloquent/engine';
import type { Engine, EngineView, ScriptApi, SessionState } from '@eloquent/engine';
import { resolveObjectState, variableValueText } from '@eloquent/model';
import type { Project, SceneObject, Slide } from '@eloquent/model';
import {
  applyTextAutofit,
  createRenderContext,
  renderInheritedLayers,
  renderObject,
  toDom,
} from '@eloquent/render';
import type { RenderContext } from '@eloquent/render';
import './player.css';

/** What the learner did, in terms triggers will understand (P4.3). */
export type PlayerInput =
  | {
      type: 'click' | 'doubleClick' | 'rightClick' | 'mouseEnter' | 'mouseLeave';
      slideId: string;
      objectId: string;
    }
  | { type: 'keyPress'; key: string };

export interface PlayerOptions {
  /** Where the browser finds an asset. Default: `assets/<hash>.<ext>`, relative to the page. */
  assetUrl?: (hash: string, ext: string) => string;
  /** A saved session to continue. */
  restore?: SessionState;
  /** Milliseconds from a steady clock. Default: `performance.now`. */
  clock?: () => number;
  /** Run the frame loop (requestAnimationFrame). Turn off to drive time with `tick`. Default true. */
  autoStart?: boolean;
  onInput?: (input: PlayerInput) => void;
  /** Called with the session state whenever the slide changes. */
  onSlideChange?: (state: SessionState) => void;
  /** Something the author should know, such as a trigger loop that was stopped. Default: the console. */
  onWarning?: (message: string) => void;
}

export interface Player {
  readonly engine: Engine;
  /** The player's root element. */
  readonly element: HTMLElement;
  /** Advance time to `nowMs` (default: the clock) and draw. The frame loop calls this. */
  tick(nowMs?: number): void;
  destroy(): void;
}

interface SlideDom {
  slideId: string;
  /** layer id → its container. */
  layers: Map<string, HTMLElement>;
  /** object id → its element. */
  objects: Map<string, HTMLElement>;
  /** object id → the object and the state it is drawn in. */
  drawn: Map<string, { object: SceneObject; state: string; refersToVariables: boolean }>;
}

/** DOM events that tell the engine what the pointer is doing to an object. */
const ENGINE_POINTER = {
  mouseover: 'enter',
  mouseout: 'leave',
  mousedown: 'down',
  mouseup: 'up',
  click: 'click',
  dblclick: 'doubleClick',
  contextmenu: 'rightClick',
} as const;

const POINTER_EVENTS = [
  ['click', 'click'],
  ['dblclick', 'doubleClick'],
  ['contextmenu', 'rightClick'],
  ['mouseover', 'mouseEnter'],
  ['mouseout', 'mouseLeave'],
] as const;

function el<K extends keyof HTMLElementTagNameMap>(
  document: Document,
  tag: K,
  className: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

/**
 * Plays a project inside `container`: the engine drives what is on stage, the
 * render package draws it, and a small frame gives previous and next. The stage
 * is scaled to fit whatever room it has.
 */
export function mountPlayer(
  container: HTMLElement,
  project: Project,
  options: PlayerOptions = {},
): Player {
  const document = container.ownerDocument;
  const window = document.defaultView!;
  /**
   * The course's own "execute JavaScript" triggers. The code gets one argument,
   * `player`, with the API in docs/player-api.md. It runs in the page, like any
   * script the course's author could have put there.
   */
  const runScript = (code: string, api: ScriptApi) => {
    const run = new window.Function('player', code) as (player: ScriptApi) => void;
    run(api);
  };
  const engine = createEngine(project, {
    ...(options.restore ? { restore: options.restore } : {}),
    runScript,
  });
  const clock = options.clock ?? (() => window.performance.now());
  const assetUrl = options.assetUrl ?? ((hash, ext) => `assets/${hash}.${ext}`);
  const context: RenderContext = createRenderContext(project, {
    assetUrl: (hash) => assetUrl(hash, project.assets[hash]?.ext ?? ''),
    idPrefix: 'play-',
    // `%Name%` in text shows the variable's value as the engine has it now.
    variables: (name) => {
      const value = engine.getVariable(name);
      return value === undefined ? undefined : variableValueText(value);
    },
  });
  const { stage: size } = project;

  // ------------------------------------------------------------------ frame
  const root = el(document, 'div', 'elo-player');
  root.tabIndex = 0;
  root.setAttribute('role', 'application');
  root.setAttribute('aria-label', project.title || 'Course');
  const bar = el(document, 'div', 'elo-player-bar');
  bar.append(el(document, 'span', 'elo-player-title', project.title));
  const viewport = el(document, 'div', 'elo-player-viewport');
  const stage = el(document, 'div', 'elo-player-stage');
  stage.style.width = `${size.width}px`;
  stage.style.height = `${size.height}px`;
  stage.style.background = project.theme.colors.background;
  stage.setAttribute('data-testid', 'player-stage');
  viewport.append(stage);
  const footer = el(document, 'div', 'elo-player-footer');
  const previous = el(document, 'button', 'elo-player-previous', 'Previous');
  const next = el(document, 'button', 'elo-player-next', 'Next');
  const position = el(document, 'span', 'elo-player-position');
  previous.type = 'button';
  next.type = 'button';
  footer.append(previous, position, next);
  root.append(bar, viewport, footer);
  container.append(root);

  // ---------------------------------------------------------------- scaling
  let scale = 1;
  const fit = () => {
    const width = viewport.clientWidth;
    const height = viewport.clientHeight;
    if (width === 0 || height === 0) return;
    scale = Math.min(width / size.width, height / size.height);
    const left = (width - size.width * scale) / 2;
    const top = (height - size.height * scale) / 2;
    stage.style.transform = `translate(${left}px, ${top}px) scale(${scale})`;
    stage.dataset['scale'] = String(scale);
  };
  const resizeObserver = new window.ResizeObserver(fit);
  resizeObserver.observe(viewport);

  // ----------------------------------------------------------- slide drawing
  let dom: SlideDom | null = null;
  let dirty = true;
  let lastSignature = '';
  /** A variable changed: text that refers to variables must be drawn again. */
  let variablesChanged = false;

  const slideById = new Map<string, Slide>();
  for (const scene of project.scenes)
    for (const slide of scene.slides) slideById.set(slide.id, slide);

  const build = (slide: Slide): SlideDom => {
    stage.replaceChildren();
    const result: SlideDom = {
      slideId: slide.id,
      layers: new Map(),
      objects: new Map(),
      drawn: new Map(),
    };
    // What the slide inherits from its master and layout, beneath everything.
    for (const node of renderInheritedLayers(slide, context)) {
      const layer = toDom(node, document) as HTMLElement;
      layer.style.pointerEvents = 'none';
      stage.append(layer);
    }
    for (const layer of [slide.baseLayer, ...slide.layers]) {
      const container = el(document, 'div', 'elo-player-layer');
      container.dataset['layerId'] = layer.id;
      for (const object of layer.objects) {
        const element = toDom(renderObject(object, context), document) as HTMLElement;
        container.append(element);
        // Which state it is drawn in, for scripts, styling and tests.
        element.dataset['state'] = 'normal';
        result.objects.set(object.id, element);
        result.drawn.set(object.id, {
          object,
          state: 'normal',
          // Cheap and safe: any percent sign anywhere in the object might be a reference.
          refersToVariables: JSON.stringify(object).includes('%'),
        });
      }
      stage.append(container);
      result.layers.set(layer.id, container);
    }
    applyTextAutofit(stage);
    return result;
  };

  /**
   * Draw an object in another state. The element itself is kept and only its
   * contents and styling replaced: a press and its release must land on the
   * same element for the browser to call it a click.
   */
  const redraw = (element: HTMLElement, object: SceneObject, state: string) => {
    const fresh = toDom(renderObject(resolveObjectState(object, state), context), document);
    for (const name of element.getAttributeNames()) element.removeAttribute(name);
    for (const name of fresh.getAttributeNames()) {
      element.setAttribute(name, fresh.getAttribute(name)!);
    }
    element.replaceChildren(...fresh.childNodes);
    applyTextAutofit(element);
  };

  const signature = (view: EngineView) =>
    JSON.stringify([
      view.slideId,
      view.slideIndex,
      view.canNext,
      view.canPrevious,
      view.controls.previous,
      view.controls.next,
      view.layers.map((l) => [l.id, l.objects.map((o) => [o.visible ? 1 : 0, o.state])]),
    ]);

  const draw = () => {
    const view = engine.getView();
    const slide = view.slideId ? slideById.get(view.slideId) : undefined;
    if (!slide) {
      stage.replaceChildren();
      dom = null;
      position.textContent = 'No slides';
      previous.disabled = next.disabled = true;
      return;
    }
    if (!dom || dom.slideId !== slide.id || dirty) {
      dom = build(slide);
      dirty = false;
      lastSignature = '';
      fit();
    }
    if (variablesChanged) {
      variablesChanged = false;
      for (const [id, drawn] of dom.drawn) {
        const element = dom.objects.get(id);
        if (element && drawn.refersToVariables) {
          redraw(element, drawn.object, drawn.state);
          element.dataset['state'] = drawn.state;
        }
      }
    }
    const sig = signature(view);
    if (sig === lastSignature) return;
    lastSignature = sig;
    const shown = new Map(view.layers.map((layer) => [layer.id, layer]));
    for (const [layerId, container] of dom.layers) {
      container.style.display = shown.has(layerId) ? '' : 'none';
    }
    for (const layer of view.layers) {
      for (const object of layer.objects) {
        const element = dom.objects.get(object.id);
        if (!element) continue;
        const drawn = dom.drawn.get(object.id);
        if (drawn && drawn.state !== object.state) {
          redraw(element, drawn.object, object.state);
          drawn.state = object.state;
          element.dataset['state'] = object.state;
        }
        element.style.display = object.visible ? '' : 'none';
      }
    }
    position.textContent = `Slide ${view.slideIndex + 1} of ${view.slideCount}`;
    previous.disabled = !view.canPrevious;
    next.disabled = !view.canNext;
    // A slide can hide either button; its triggers can still move on.
    previous.hidden = !view.controls.previous;
    next.hidden = !view.controls.next;
  };

  // ------------------------------------------------------------------ events
  /** Web addresses only, in a new tab or window that cannot reach back into the course. */
  const openUrl = (url: string) => {
    let address: URL;
    try {
      address = new URL(url, window.location.href);
    } catch {
      return;
    }
    if (
      address.protocol !== 'https:' &&
      address.protocol !== 'http:' &&
      address.protocol !== 'mailto:'
    ) {
      return;
    }
    window.open(address.href, '_blank', 'noopener,noreferrer');
  };
  options.onWarning ??= (message) => window.console.warn(`[Eloquent] ${message}`);

  const stopEngineEvents = engine.on((event) => {
    if (event.type === 'variableChange') variablesChanged = true;
    if (event.type === 'openUrl') openUrl(event.url);
    if (event.type === 'warning') options.onWarning?.(event.message);
    if (event.type === 'slideEnter') {
      dirty = true;
      options.onSlideChange?.(engine.getState());
    }
  });

  const objectIdOf = (target: EventTarget | null): string | null => {
    const found = (target as Element | null)?.closest?.('[data-object-id]');
    return found?.getAttribute('data-object-id') ?? null;
  };
  const listeners: Array<() => void> = [];
  const listen = <T extends Event>(
    target: EventTarget,
    type: string,
    handler: (event: T) => void,
  ) => {
    target.addEventListener(type, handler as EventListener);
    listeners.push(() => target.removeEventListener(type, handler as EventListener));
  };

  /**
   * `objectId` is passed when the caller already knows it: once an object has
   * been redrawn, the event's own target is no longer in the page to ask.
   */
  const pointerEvent = (
    domType: string,
    event: MouseEvent,
    objectId: string | null = objectIdOf(event.target),
  ) => {
    const slideId = engine.getView().slideId;
    if (!objectId || !slideId) return;
    // Entering or leaving the object itself, not moving between its parts.
    if (domType === 'mouseover' || domType === 'mouseout') {
      if (objectIdOf(event.relatedTarget) === objectId) return;
    }
    if (domType === 'contextmenu') event.preventDefault();
    // The engine applies the built-in states (hover, down, selected, visited)
    // and says whether the object takes input at all.
    const kind = ENGINE_POINTER[domType as keyof typeof ENGINE_POINTER];
    const accepted = kind
      ? engine.pointer(kind, objectId)
      : !['disabled', 'hidden'].includes(
          engine
            .getView()
            .layers.flatMap((layer) => layer.objects)
            .find((object) => object.id === objectId)?.state ?? '',
        );
    if (!accepted) return;
    const inputType = POINTER_EVENTS.find(([type]) => type === domType)?.[1];
    if (inputType) options.onInput?.({ type: inputType, slideId, objectId });
    draw();
  };
  // A click is a press and a release on the same object. The browser's own
  // click event cannot be used: drawing the pressed state replaces the node the
  // press landed on, and browsers then do not report a click at all.
  let pressed: string | null = null;
  listen<MouseEvent>(stage, 'mousedown', (event) => {
    if (event.button === 0) pressed = objectIdOf(event.target);
  });
  listen<MouseEvent>(document, 'mouseup', (event) => {
    const released = objectIdOf(event.target);
    const wasPressed = pressed;
    pressed = null;
    if (event.button !== 0 || !wasPressed) return;
    if (released === wasPressed) {
      pointerEvent('mouseup', event, wasPressed);
      pointerEvent('click', event, wasPressed);
    } else if (engine.pointer('up', wasPressed)) draw();
  });
  for (const domType of ['dblclick', 'contextmenu', 'mouseover', 'mouseout', 'mousedown']) {
    listen<MouseEvent>(stage, domType, (event) => pointerEvent(domType, event));
  }

  listen<KeyboardEvent>(root, 'keydown', (event) => {
    if (event.target instanceof window.HTMLButtonElement && event.key === ' ') return;
    options.onInput?.({ type: 'keyPress', key: event.key });
    // Key-press triggers first; the built-in keys still move between slides.
    engine.key(event.key);
    const { controls } = engine.getView();
    // The keys do what the buttons do, so a hidden button's key does nothing.
    if ((event.key === 'ArrowRight' || event.key === 'PageDown') && controls.next) engine.next();
    else if ((event.key === 'ArrowLeft' || event.key === 'PageUp') && controls.previous) {
      engine.previous();
    } else {
      draw();
      return;
    }
    event.preventDefault();
    draw();
  });
  listen(previous, 'click', () => {
    engine.previous();
    draw();
  });
  listen(next, 'click', () => {
    engine.next();
    draw();
  });

  // ------------------------------------------------------------------- loop
  const tick = (nowMs: number = clock()) => {
    engine.tick(nowMs);
    draw();
  };
  let frame = 0;
  let running = options.autoStart !== false;
  const loop = () => {
    if (!running) return;
    tick();
    frame = window.requestAnimationFrame(loop);
  };
  tick(); // sets the engine's time reference and draws the first frame
  if (running) frame = window.requestAnimationFrame(loop);

  return {
    engine,
    element: root,
    tick,
    destroy() {
      running = false;
      window.cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      stopEngineEvents();
      for (const remove of listeners) remove();
      root.remove();
    },
  };
}
