import { allSlides, BUILT_IN_VARIABLES, isBuiltInVariableName } from '@eloquent/model';
import type { BuiltInVariableName } from '@eloquent/model';
import type { Layer, Project, SceneObject, Slide, VariableValue } from '@eloquent/model';
import type {
  Engine,
  EngineEvent,
  EngineListener,
  EngineOptions,
  EngineView,
  LayerView,
  SavedSlide,
  SessionState,
} from './types';

interface LayerRuntime {
  layer: Layer;
  isBase: boolean;
  shown: boolean;
  playhead: number;
  paused: boolean;
  ended: boolean;
  /** Ids of the objects currently on stage. */
  onStage: Set<string>;
}

interface SlideRuntime {
  slide: Slide;
  base: LayerRuntime;
  overlays: LayerRuntime[];
  objectStates: Map<string, string>;
  /** Selected (`s`) and visited (`v`) marks per object, in the order applied. Only objects that differ from their start. */
  marks: Map<string, Mark[]>;
  /** Objects under the pointer, and objects being pressed. Never saved. */
  hover: Set<string>;
  down: Set<string>;
  /** Overlay ids shown at some point since this entry (for `resume` layers). */
  everShown: Set<string>;
}

type Mark = 's' | 'v';

/** Whether `object` is on stage with the playhead at `t`. `untilEnd` lasts to the timeline's end, inclusive. */
export function isOnStage(object: SceneObject, t: number): boolean {
  const { start, duration } = object.timing;
  return t >= start && (duration === 'untilEnd' || t < start + duration);
}

export function createEngine(project: Project, options: EngineOptions = {}): Engine {
  const order = allSlides(project).map(({ slide }) => slide);
  const slideIndex = new Map(order.map((slide, index) => [slide.id, index]));
  const variableByName = new Map(project.variables.map((v) => [v.name.toLowerCase(), v]));
  const values = new Map<string, VariableValue>(project.variables.map((v) => [v.id, v.default]));
  const visited = new Set<string>();
  const saved = new Map<string, SavedSlide>();
  const listeners = new Set<EngineListener>();
  const pending: EngineEvent[] = [];
  let flushing = false;
  let lastNow: number | null = null;
  /** Seconds the course has been running, over the whole session. */
  let elapsed = 0;
  let current: SlideRuntime | null = null;

  // ----------------------------------------------------------------- events

  const emit = (event: EngineEvent) => pending.push(event);
  const flush = () => {
    if (flushing) return;
    flushing = true;
    try {
      while (pending.length > 0) {
        const event = pending.shift()!;
        for (const listener of [...listeners]) listener(event);
      }
    } finally {
      flushing = false;
    }
  };

  // ----------------------------------------------------------------- layers

  const newLayer = (layer: Layer, isBase: boolean): LayerRuntime => ({
    layer,
    isBase,
    shown: isBase,
    playhead: 0,
    paused: false,
    ended: false,
    onStage: new Set(),
  });

  const layersOf = (rt: SlideRuntime) => [rt.base, ...rt.overlays];
  const shownLayers = (rt: SlideRuntime) => layersOf(rt).filter((l) => l.shown);

  /** Work out what is on stage at the layer's playhead and announce the changes. */
  const settle = (rt: SlideRuntime, layer: LayerRuntime, from: number, announce: boolean) => {
    const slideId = rt.slide.id;
    const layerId = layer.layer.id;
    const now = new Set<string>();
    for (const object of layer.layer.objects) {
      if (isOnStage(object, layer.playhead)) now.add(object.id);
    }
    if (announce) {
      for (const object of layer.layer.objects) {
        if (layer.onStage.has(object.id) && !now.has(object.id)) {
          emit({ type: 'objectLeave', slideId, layerId, objectId: object.id });
        }
      }
      for (const object of layer.layer.objects) {
        if (!layer.onStage.has(object.id) && now.has(object.id)) {
          emit({ type: 'objectEnter', slideId, layerId, objectId: object.id });
        }
      }
      for (const cue of layer.layer.timeline.cuePoints) {
        if (cue.time > from && cue.time <= layer.playhead) {
          emit({ type: 'cuePoint', slideId, layerId, cuePointId: cue.id });
        }
      }
    }
    layer.onStage = now;
    const atEnd = layer.playhead >= layer.layer.timeline.duration;
    if (atEnd && !layer.ended) {
      layer.ended = true;
      if (announce) emit({ type: 'timelineEnd', slideId, layerId });
    } else if (!atEnd) {
      layer.ended = false;
    }
  };

  const basePausedByOverlay = (rt: SlideRuntime) =>
    rt.overlays.some((l) => l.shown && l.layer.properties.pauseBaseTimeline);

  const isPaused = (rt: SlideRuntime, layer: LayerRuntime) =>
    layer.paused || (layer.isBase && basePausedByOverlay(rt));

  // ------------------------------------------------------------- slide enter

  const snapshot = (rt: SlideRuntime): SavedSlide => {
    const result: SavedSlide = {};
    const o: Record<string, string> = {};
    for (const [id, state] of rt.objectStates) o[id] = state;
    if (Object.keys(o).length > 0) result.o = o;
    const f: Record<string, string> = {};
    for (const [id, marks] of rt.marks) f[id] = marks.join('');
    if (Object.keys(f).length > 0) result.f = f;
    const l = rt.overlays.filter((layer) => layer.shown).map((layer) => layer.layer.id);
    if (l.length > 0) result.l = l;
    const t: Record<string, number> = {};
    for (const layer of layersOf(rt)) {
      if (layer.playhead > 0 && (layer.isBase || layer.shown)) t[layer.layer.id] = layer.playhead;
    }
    if (Object.keys(t).length > 0) result.t = t;
    return result;
  };

  const initialStates = (slide: Slide) => {
    const result = new Map<string, string>();
    const layers = [slide.baseLayer, ...slide.layers];
    for (const layer of layers)
      for (const object of layer.objects) result.set(object.id, object.initialState);
    return result;
  };

  const interactiveObjectIds = (slide: Slide) => {
    const ids = new Set<string>();
    for (const layer of [slide.baseLayer, ...slide.layers]) {
      for (const object of layer.objects) if (object.type === 'button') ids.add(object.id);
    }
    return ids;
  };

  const shouldResume = (slide: Slide, memory: SavedSlide | undefined, forced: boolean) => {
    if (!memory) return false;
    if (forced) return true;
    const mode = slide.properties.onRevisit;
    if (mode === 'resume') return true;
    if (mode === 'reset') return false;
    const interactive = interactiveObjectIds(slide);
    return [...Object.keys(memory.o ?? {}), ...Object.keys(memory.f ?? {})].some((id) =>
      interactive.has(id),
    );
  };

  const leaveSlide = () => {
    if (!current) return;
    saved.set(current.slide.id, snapshot(current));
    emit({ type: 'slideExit', slideId: current.slide.id });
    current = null;
  };

  const enterSlide = (slide: Slide, forcedResume = false) => {
    const memory = saved.get(slide.id);
    const resume = shouldResume(slide, memory, forcedResume);
    const rt: SlideRuntime = {
      slide,
      base: newLayer(slide.baseLayer, true),
      overlays: slide.layers.map((layer) => newLayer(layer, false)),
      objectStates: new Map(),
      marks: new Map(),
      hover: new Set(),
      down: new Set(),
      everShown: new Set(),
    };
    current = rt;
    visited.add(slide.id);
    const initial = initialStates(slide);
    const known = new Set(initial.keys());

    if (resume && memory) {
      for (const [id, state] of Object.entries(memory.o ?? {})) {
        if (known.has(id)) rt.objectStates.set(id, state);
      }
      for (const [id, marks] of Object.entries(memory.f ?? {})) {
        if (known.has(id)) {
          rt.marks.set(
            id,
            [...marks].filter((m): m is Mark => m === 's' || m === 'v'),
          );
        }
      }
      for (const layer of layersOf(rt)) {
        const at = memory.t?.[layer.layer.id];
        if (at !== undefined) layer.playhead = Math.min(at, layer.layer.timeline.duration);
      }
      for (const layer of rt.overlays) {
        if (memory.l?.includes(layer.layer.id)) {
          layer.shown = true;
          rt.everShown.add(layer.layer.id);
        }
      }
      for (const layer of layersOf(rt)) settle(rt, layer, layer.playhead, false);
      emit({ type: 'slideEnter', slideId: slide.id, resumed: true });
      return;
    }

    emit({ type: 'slideEnter', slideId: slide.id, resumed: false });
    emit({ type: 'timelineStart', slideId: slide.id, layerId: slide.baseLayer.id });
    settle(rt, rt.base, 0, true);
  };

  const goTo = (slide: Slide, forcedResume = false) => {
    leaveSlide();
    enterSlide(slide, forcedResume);
  };

  // -------------------------------------------------------------------- time

  const advanceLayer = (rt: SlideRuntime, layer: LayerRuntime, seconds: number) => {
    if (isPaused(rt, layer) || layer.ended || seconds <= 0) return;
    const from = layer.playhead;
    layer.playhead = Math.min(layer.layer.timeline.duration, from + seconds);
    settle(rt, layer, from, true);
  };

  const tick = (nowMs: number) => {
    const delta = lastNow === null ? 0 : Math.max(0, nowMs - lastNow);
    lastNow = lastNow === null ? nowMs : Math.max(lastNow, nowMs);
    const rt = current;
    if (delta === 0) return flush();
    const seconds = delta / 1000;
    const wholeBefore = Math.floor(elapsed);
    elapsed += seconds;
    if (Math.floor(elapsed) !== wholeBefore) {
      // Text showing %ElapsedSeconds% follows it like any other variable.
      emit({
        type: 'variableChange',
        variableId: 'builtin:ElapsedSeconds',
        name: 'ElapsedSeconds',
        value: Math.floor(elapsed),
      });
    }
    if (!rt) return flush();
    const baseWasEnded = rt.base.ended;
    for (const layer of shownLayers(rt)) advanceLayer(rt, layer, seconds);
    flush();
    if (
      current === rt &&
      !baseWasEnded &&
      rt.base.ended &&
      rt.slide.properties.advance === 'auto'
    ) {
      navigate(1);
    }
  };

  // -------------------------------------------------------------- navigation

  const navigate = (step: 1 | -1): boolean => {
    if (!current) return false;
    const target = order[(slideIndex.get(current.slide.id) ?? -1) + step];
    if (!target) return false;
    goTo(target);
    flush();
    return true;
  };

  // ------------------------------------------------------------------- layers

  const requireLayer = (layerId: string): LayerRuntime => {
    const found = current && layersOf(current).find((l) => l.layer.id === layerId);
    if (!found) throw new Error(`No layer "${layerId}" on the current slide`);
    return found;
  };

  const hideOverlay = (rt: SlideRuntime, layer: LayerRuntime) => {
    if (!layer.shown) return;
    layer.shown = false;
    for (const id of layer.onStage) {
      emit({ type: 'objectLeave', slideId: rt.slide.id, layerId: layer.layer.id, objectId: id });
    }
    layer.onStage = new Set();
    emit({ type: 'layerHide', slideId: rt.slide.id, layerId: layer.layer.id });
  };

  // ------------------------------------------------------------------ states

  const objectsOf = (rt: SlideRuntime) => layersOf(rt).flatMap((layer) => layer.layer.objects);
  const has = (object: SceneObject, stateId: string) =>
    object.states.some((state) => state.id === stateId);

  /** An object that starts selected or visited starts with that mark, on top of normal. */
  const startMarks = (object: SceneObject): Mark[] =>
    object.initialState === 'selected' ? ['s'] : object.initialState === 'visited' ? ['v'] : [];
  const marksOf = (rt: SlideRuntime, object: SceneObject) =>
    rt.marks.get(object.id) ?? startMarks(object);
  const setMarks = (rt: SlideRuntime, object: SceneObject, marks: Mark[]) => {
    if (marks.join('') === startMarks(object).join('')) rt.marks.delete(object.id);
    else rt.marks.set(object.id, marks);
  };
  /** The state last set on the object itself, under any marks. */
  const explicitOf = (rt: SlideRuntime, object: SceneObject) =>
    rt.objectStates.get(object.id) ??
    (startMarks(object).length > 0 ? 'normal' : object.initialState);

  const shownState = (rt: SlideRuntime, object: SceneObject): string => {
    const explicit = explicitOf(rt, object);
    if (explicit === 'disabled' || explicit === 'hidden') return explicit;
    if (rt.down.has(object.id) && has(object, 'down')) return 'down';
    if (rt.hover.has(object.id) && has(object, 'hover')) return 'hover';
    const marks = marksOf(rt, object);
    for (let i = marks.length - 1; i >= 0; i--) {
      const stateId = marks[i] === 's' ? 'selected' : 'visited';
      if (has(object, stateId)) return stateId;
    }
    return explicit;
  };

  /** Make a change to states and announce every object whose drawn state it altered. */
  const changeStates = (rt: SlideRuntime, change: () => void): boolean => {
    const objects = objectsOf(rt);
    const before = objects.map((object) => shownState(rt, object));
    change();
    let changed = false;
    objects.forEach((object, index) => {
      const state = shownState(rt, object);
      if (state === before[index]) return;
      changed = true;
      emit({ type: 'objectStateChange', slideId: rt.slide.id, objectId: object.id, state });
    });
    return changed;
  };

  const mark = (rt: SlideRuntime, object: SceneObject, which: Mark, on: boolean) => {
    const rest = marksOf(rt, object).filter((each) => each !== which);
    setMarks(rt, object, on ? [...rest, which] : rest);
  };

  /** Select an object; in a button set, that deselects the others. */
  const select = (rt: SlideRuntime, object: SceneObject) => {
    if (object.buttonSet !== null) {
      for (const other of objectsOf(rt)) {
        if (other !== object && other.buttonSet === object.buttonSet) mark(rt, other, 's', false);
      }
    }
    mark(rt, object, 's', true);
  };

  const acceptsInput = (rt: SlideRuntime, object: SceneObject): boolean => {
    const layer = layersOf(rt).find((each) => each.layer.objects.includes(object));
    if (!layer || !layer.shown || !layer.onStage.has(object.id)) return false;
    const explicit = explicitOf(rt, object);
    if (explicit === 'disabled' || explicit === 'hidden') return false;
    if (layer.isBase && rt.overlays.some((l) => l.shown && l.layer.properties.blockBaseClicks)) {
      return false;
    }
    return true;
  };

  // --------------------------------------------------------------- variables

  const builtIn = (name: BuiltInVariableName): number => {
    switch (name) {
      case 'SlideNumber':
        return current ? (slideIndex.get(current.slide.id) ?? -1) + 1 : 0;
      case 'SlideCount':
        return order.length;
      case 'SlidesViewed':
        return visited.size;
      case 'PercentComplete':
        return order.length === 0 ? 0 : Math.round((visited.size / order.length) * 100);
      case 'ElapsedSeconds':
        return Math.floor(elapsed);
    }
  };
  const builtInNamed = (name: string) =>
    BUILT_IN_VARIABLES.find((each) => each.name.toLowerCase() === name.toLowerCase())?.name;

  // ------------------------------------------------------------------ restore

  const restore = options.restore;
  if (restore) {
    for (const [id, value] of Object.entries(restore.x ?? {})) {
      const variable = project.variables.find((v) => v.id === id);
      if (variable && typeof value === typeof variable.default) values.set(id, value);
    }
    if (typeof restore.e === 'number' && restore.e > 0) elapsed = restore.e;
    for (const id of restore.vis ?? []) if (slideIndex.has(id)) visited.add(id);
    for (const [id, memory] of Object.entries(restore.sv ?? {})) {
      if (slideIndex.has(id)) saved.set(id, memory);
    }
  }
  const first = (restore?.s !== undefined && order[slideIndex.get(restore.s) ?? -1]) || order[0];
  if (first) {
    // A restored session continues the slide where it was; a new one starts at the beginning.
    enterSlide(first, restore?.s === first.id);
    flush();
  }

  // --------------------------------------------------------------------- API

  const viewLayer = (rt: SlideRuntime, layer: LayerRuntime): LayerView => {
    const baseHidden =
      layer.isBase && rt.overlays.some((l) => l.shown && l.layer.properties.hideBaseObjects);
    return {
      id: layer.layer.id,
      isBase: layer.isBase,
      shown: layer.shown,
      playhead: layer.playhead,
      duration: layer.layer.timeline.duration,
      paused: isPaused(rt, layer),
      ended: layer.ended,
      blocksBase: !layer.isBase && layer.layer.properties.blockBaseClicks,
      objects: layer.layer.objects.map((object) => {
        const state = shownState(rt, object);
        const onStage = layer.onStage.has(object.id);
        return {
          id: object.id,
          onStage,
          state,
          visible: onStage && state !== 'hidden' && !baseHidden,
        };
      }),
    };
  };

  const getView = (): EngineView => {
    const variables: Record<string, VariableValue> = {};
    for (const variable of project.variables) variables[variable.name] = values.get(variable.id)!;
    for (const { name } of BUILT_IN_VARIABLES) variables[name] = builtIn(name);
    const index = current ? (slideIndex.get(current.slide.id) ?? -1) : -1;
    return {
      slideId: current?.slide.id ?? null,
      slideIndex: index,
      slideCount: order.length,
      canNext: index >= 0 && index < order.length - 1,
      canPrevious: index > 0,
      layers: current ? shownLayers(current).map((layer) => viewLayer(current!, layer)) : [],
      variables,
    };
  };

  return {
    tick,
    next: () => navigate(1),
    previous: () => navigate(-1),

    jumpToSlide(slideId) {
      const target = order[slideIndex.get(slideId) ?? -1];
      if (!target) throw new Error(`No slide with id "${slideId}"`);
      goTo(target);
      flush();
    },

    seek(layerId, seconds) {
      const layer = requireLayer(layerId);
      if (!current || !layer.shown) return;
      const from = layer.playhead;
      layer.playhead = Math.min(layer.layer.timeline.duration, Math.max(0, seconds));
      settle(current, layer, Math.min(from, layer.playhead), true);
      flush();
    },

    setPaused(layerId, paused) {
      requireLayer(layerId).paused = paused;
    },

    showLayer(layerId) {
      const layer = requireLayer(layerId);
      const rt = current!;
      if (layer.isBase || layer.shown) return;
      if (layer.layer.properties.hideOtherLayers) {
        for (const other of rt.overlays) if (other !== layer) hideOverlay(rt, other);
      }
      const resumes = layer.layer.properties.onRevisit === 'resume' && rt.everShown.has(layerId);
      if (!resumes) {
        layer.playhead = 0;
        layer.ended = false;
        layer.onStage = new Set();
      }
      layer.shown = true;
      rt.everShown.add(layerId);
      emit({ type: 'layerShow', slideId: rt.slide.id, layerId });
      if (!resumes) emit({ type: 'timelineStart', slideId: rt.slide.id, layerId });
      settle(rt, layer, layer.playhead, true);
      flush();
    },

    hideLayer(layerId) {
      const layer = requireLayer(layerId);
      if (layer.isBase) return;
      hideOverlay(current!, layer);
      flush();
    },

    pointer(kind, objectId) {
      const rt = current;
      const object = rt && objectsOf(rt).find((each) => each.id === objectId);
      if (!rt || !object || !acceptsInput(rt, object)) return false;
      changeStates(rt, () => {
        if (kind === 'enter') rt.hover.add(objectId);
        else if (kind === 'leave') {
          rt.hover.delete(objectId);
          rt.down.delete(objectId);
        } else if (kind === 'down') rt.down.add(objectId);
        else if (kind === 'up') rt.down.delete(objectId);
        else {
          if (has(object, 'selected')) {
            const selected = marksOf(rt, object).includes('s');
            // In a button set a click always selects; alone, it toggles.
            if (object.buttonSet !== null || !selected) select(rt, object);
            else mark(rt, object, 's', false);
          }
          // Visited is applied by the first click and then stays.
          if (has(object, 'visited') && !marksOf(rt, object).includes('v'))
            mark(rt, object, 'v', true);
        }
      });
      flush();
      return true;
    },

    setObjectState(objectId, stateId) {
      const rt = current;
      const object = rt && objectsOf(rt).find((each) => each.id === objectId);
      if (!rt || !object || !has(object, stateId)) return false;
      const changed = changeStates(rt, () => {
        const explicit = (value: string) => {
          if (value === object.initialState && startMarks(object).length === 0) {
            rt.objectStates.delete(objectId);
          } else rt.objectStates.set(objectId, value);
        };
        if (stateId === 'selected') select(rt, object);
        else if (stateId === 'visited') mark(rt, object, 'v', true);
        else if (stateId === 'normal') {
          // Back to normal clears selected and visited as well.
          setMarks(rt, object, []);
          explicit('normal');
        } else {
          explicit(stateId);
          if (stateId === 'disabled' || stateId === 'hidden') {
            rt.hover.delete(objectId);
            rt.down.delete(objectId);
          }
        }
      });
      flush();
      return changed;
    },

    getVariable: (name) => {
      const provided = builtInNamed(name);
      if (provided) return builtIn(provided);
      const variable = variableByName.get(name.toLowerCase());
      return variable ? values.get(variable.id) : undefined;
    },

    setVariable(name, value) {
      if (isBuiltInVariableName(name)) throw new Error(`"${name}" is built in and cannot be set`);
      const variable = variableByName.get(name.toLowerCase());
      if (!variable) throw new Error(`No variable named "${name}"`);
      if (typeof value !== typeof variable.default) {
        throw new Error(`Variable "${variable.name}" holds ${variable.type} values`);
      }
      if (values.get(variable.id) === value) return;
      values.set(variable.id, value);
      emit({ type: 'variableChange', variableId: variable.id, name: variable.name, value });
      flush();
    },

    getView,

    on(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },

    getState() {
      const state: SessionState = { v: 1 };
      if (current) state.s = current.slide.id;
      const x: Record<string, VariableValue> = {};
      for (const variable of project.variables) {
        const value = values.get(variable.id)!;
        if (value !== variable.default) x[variable.id] = value;
      }
      if (Object.keys(x).length > 0) state.x = x;
      if (visited.size > 0) state.vis = [...visited];
      if (elapsed > 0) state.e = Math.round(elapsed * 10) / 10;
      const sv: Record<string, SavedSlide> = {};
      for (const [id, memory] of saved) {
        if (id !== current?.slide.id && Object.keys(memory).length > 0) sv[id] = memory;
      }
      if (current) {
        const live = snapshot(current);
        if (Object.keys(live).length > 0) sv[current.slide.id] = live;
      }
      if (Object.keys(sv).length > 0) state.sv = sv;
      return state;
    },
  };
}
