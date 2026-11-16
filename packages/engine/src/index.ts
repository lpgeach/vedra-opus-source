/**
 * @eloquent/engine — headless runtime: timelines, states, triggers, variables,
 * quiz scoring. Driven by an injected clock; never touches the DOM or timers.
 *
 * May import @eloquent/model only. See docs/PLAN.md section 5 and
 * docs/briefs/P3.1-engine-core.md.
 */
export { createEngine, isOnStage } from './engine';
export type {
  Engine,
  EngineEvent,
  EngineListener,
  EngineOptions,
  EngineView,
  LayerView,
  ObjectView,
  PointerKind,
  SavedSlide,
  SessionState,
} from './types';
