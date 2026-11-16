import { createEngine } from '@eloquent/engine';
import type { Engine, EngineView, SessionState } from '@eloquent/engine';
import type { Project, Slide } from '@eloquent/model';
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
}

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
  const engine = createEngine(project, options.restore ? { restore: options.restore } : {});
  const clock = options.clock ?? (() => window.performance.now());
  const assetUrl = options.assetUrl ?? ((hash, ext) => `assets/${hash}.${ext}`);
  const context: RenderContext = createRenderContext(project, {
    assetUrl: (hash) => assetUrl(hash, project.assets[hash]?.ext ?? ''),
    idPrefix: 'play-',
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

  const slideById = new Map<string, Slide>();
  for (const scene of project.scenes)
    for (const slide of scene.slides) slideById.set(slide.id, slide);

  const build = (slide: Slide): SlideDom => {
    stage.replaceChildren();
    const result: SlideDom = { slideId: slide.id, layers: new Map(), objects: new Map() };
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
        result.objects.set(object.id, element);
      }
      stage.append(container);
      result.layers.set(layer.id, container);
    }
    applyTextAutofit(stage);
    return result;
  };

  const signature = (view: EngineView) =>
    JSON.stringify([
      view.slideId,
      view.slideIndex,
      view.canNext,
      view.canPrevious,
      view.layers.map((l) => [l.id, l.objects.map((o) => (o.visible ? 1 : 0))]),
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
        if (element) element.style.display = object.visible ? '' : 'none';
      }
    }
    position.textContent = `Slide ${view.slideIndex + 1} of ${view.slideCount}`;
    previous.disabled = !view.canPrevious;
    next.disabled = !view.canNext;
  };

  // ------------------------------------------------------------------ events
  const stopEngineEvents = engine.on((event) => {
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

  for (const [domType, inputType] of POINTER_EVENTS) {
    listen<MouseEvent>(stage, domType, (event) => {
      const objectId = objectIdOf(event.target);
      const slideId = engine.getView().slideId;
      if (!objectId || !slideId) return;
      // Entering or leaving the object itself, not moving between its parts.
      if (domType === 'mouseover' || domType === 'mouseout') {
        const related = objectIdOf(event.relatedTarget);
        if (related === objectId) return;
      }
      if (domType === 'contextmenu') event.preventDefault();
      options.onInput?.({ type: inputType, slideId, objectId });
    });
  }

  listen<KeyboardEvent>(root, 'keydown', (event) => {
    if (event.target instanceof window.HTMLButtonElement && event.key === ' ') return;
    options.onInput?.({ type: 'keyPress', key: event.key });
    if (event.key === 'ArrowRight' || event.key === 'PageDown') engine.next();
    else if (event.key === 'ArrowLeft' || event.key === 'PageUp') engine.previous();
    else return;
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
