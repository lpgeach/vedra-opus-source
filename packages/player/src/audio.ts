import type { Engine, EngineView } from '@eloquent/engine';
import { forEachObject } from '@eloquent/model';
import type { AudioObject, Project } from '@eloquent/model';

/** An element more than this far from where the engine says it should be is moved. */
const DRIFT = 0.3;

export interface Soundboard {
  /** Tell the engine where each playing element is (before `engine.tick`). */
  report(engine: Engine): void;
  /** Make the elements do what the view says: play or pause, at the right place and volume. */
  sync(view: EngineView): void;
  /** After the learner allowed sound: play again what should be playing. */
  retry(view: EngineView): void;
  destroy(): void;
}

/**
 * The sound of the current slide: one audio element for each audio object on
 * it, kept in a hidden container (not on the stage, so clicks never reach
 * them). The engine decides what plays (docs/briefs/P6.1-audio.md); this only
 * follows it, and reports the elements' times back so audio can keep time.
 */
export function createSoundboard(
  project: Project,
  container: HTMLElement,
  assetUrl: (hash: string, ext: string) => string,
  events: {
    /** The browser refused to play sound before the learner did something. */
    onBlocked(): void;
    onWarning(message: string): void;
  },
): Soundboard {
  const document = container.ownerDocument;
  const holder = document.createElement('div');
  holder.className = 'elo-player-media';
  holder.hidden = true;
  container.append(holder);

  const slides = new Map(
    project.scenes.flatMap((scene) => scene.slides).map((slide) => [slide.id, slide]),
  );
  let slideId: string | null = null;
  let elements = new Map<string, HTMLAudioElement>();
  const warned = new Set<string>();

  const clear = () => {
    for (const element of elements.values()) {
      element.pause();
      element.removeAttribute('src');
      element.load();
    }
    holder.replaceChildren();
    elements = new Map();
  };

  const load = (id: string | null) => {
    clear();
    slideId = id;
    const slide = id ? slides.get(id) : undefined;
    if (!slide) return;
    for (const layer of [slide.baseLayer, ...slide.layers]) {
      forEachObject(layer.objects, (object) => {
        if (object.type !== 'audio') return;
        const audio = object as AudioObject;
        const meta = project.assets[audio.props.asset];
        if (!meta) return;
        const element = document.createElement('audio');
        element.preload = 'auto';
        element.dataset['mediaId'] = audio.id;
        element.src = assetUrl(audio.props.asset, meta.ext);
        holder.append(element);
        elements.set(audio.id, element);
      });
    }
  };

  const play = (id: string, element: HTMLAudioElement) => {
    const started = element.play();
    started?.catch((error: unknown) => {
      const name = (error as { name?: string } | null)?.name;
      // Paused again before it started: nothing went wrong.
      if (name === 'AbortError') return;
      if (name === 'NotAllowedError') {
        events.onBlocked();
        return;
      }
      if (!warned.has(id)) {
        warned.add(id);
        events.onWarning(`A sound on this slide could not be played (${name ?? 'unknown error'}).`);
      }
    });
  };

  const sync = (view: EngineView) => {
    if (view.slideId !== slideId) load(view.slideId);
    const wanted = new Map(view.layers.flatMap((layer) => layer.media).map((m) => [m.id, m]));
    for (const [id, element] of elements) {
      const media = wanted.get(id);
      if (!media || !media.playing) {
        if (!element.paused) element.pause();
        // A stopped sound starts again from the beginning; a paused one from where it is.
        const at = media ? media.time : 0;
        if (Math.abs(element.currentTime - at) > DRIFT) element.currentTime = at;
        continue;
      }
      if (element.volume !== media.volume) element.volume = media.volume;
      if (Math.abs(element.currentTime - media.time) > DRIFT) element.currentTime = media.time;
      if (element.paused) play(id, element);
    }
  };

  return {
    report(engine) {
      for (const [id, element] of elements) {
        if (!element.paused && !element.ended) engine.mediaTime(id, element.currentTime);
      }
    },
    sync,
    retry(view) {
      for (const element of elements.values()) element.pause();
      sync(view);
    },
    destroy() {
      clear();
      holder.remove();
    },
  };
}
