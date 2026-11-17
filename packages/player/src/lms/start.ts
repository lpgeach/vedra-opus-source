import { reportStatus } from '@eloquent/engine';
import type { Engine } from '@eloquent/engine';
import type { Project } from '@eloquent/model';
import { mountPlayer } from '../player';
import type { Player, PlayerOptions } from '../player';
import type { LmsDriver } from './driver';
import { scorm12Driver } from './scorm12';
import { scorm2004Driver } from './scorm2004';
import type { Scorm2004Edition } from './scorm2004';
import { decodeSession, encodeSession } from './suspend';

/** The LMS standards a course can report to. */
export type LmsStandard = 'scorm12' | 'scorm2004';

export interface StartOptions extends Omit<PlayerOptions, 'restore'> {
  /** Which LMS standard to report to; leave out for a course on a web page. */
  lms?: LmsStandard;
  /** For SCORM 2004: the edition published, which sets how much the LMS keeps. Default 4. */
  edition?: Scorm2004Edition;
}

function driverFor(window: Window, options: StartOptions, warn: (m: string) => void) {
  switch (options.lms) {
    case 'scorm12':
      return scorm12Driver(window, warn);
    case 'scorm2004':
      return scorm2004Driver(window, warn, options.edition ?? 4);
    default:
      return null;
  }
}

/**
 * Start a published course: connect to its LMS (if any), continue the saved
 * session according to the course's resume setting, and keep the LMS told:
 * on every slide change, when completion changes, and when the page closes.
 */
export function startCourse(
  container: HTMLElement,
  project: Project,
  options: StartOptions = {},
): Player {
  const window = container.ownerDocument.defaultView!;
  const warn =
    options.onWarning ?? ((message: string) => window.console.warn(`[Eloquent] ${message}`));
  const driver: LmsDriver | null = driverFor(window, options, warn);
  const connected = driver?.init() ?? false;
  const restore =
    connected && driver!.isResuming() ? decodeSession(project, driver!.getSuspendData()) : null;
  const started = window.performance.now();
  let player: Player | null = null;
  let lastDropped = '';

  const save = (engine: Engine | null | undefined, commit: boolean) => {
    if (!connected || !driver || !engine) return;
    const { text, dropped } = encodeSession(project, engine.getState(), driver.suspendLimit);
    if (dropped.length > 0 && dropped.join() !== lastDropped) {
      lastDropped = dropped.join();
      warn(`To fit what the LMS will store, this left out: ${dropped.join(', ')}.`);
    }
    driver.setSuspendData(text);
    driver.setBookmark(String(engine.getView().slideIndex + 1));
    driver.setStatus(reportStatus(project.tracking.reporting, engine.getTracking()));
    if (commit) driver.commit();
  };

  player = mountPlayer(container, project, {
    ...options,
    onWarning: warn,
    ...(restore ? { restore } : {}),
    // Where the learner starts, once they are playing (after any resume question).
    onStart: (engine) => {
      save(engine, true);
      options.onStart?.(engine);
    },
    onSlideChange: (state) => {
      save(player?.engine, true);
      options.onSlideChange?.(state);
    },
    onTrackingChange: (tracking) => {
      if (connected && driver) {
        driver.setStatus(reportStatus(project.tracking.reporting, tracking));
        driver.commit();
      }
      options.onTrackingChange?.(tracking);
    },
  });

  let finished = false;
  const finish = () => {
    if (finished || !connected || !driver) return;
    finished = true;
    save(player?.engine, false);
    const complete = player?.engine?.getTracking().complete ?? false;
    driver.terminate((window.performance.now() - started) / 1000, complete);
  };
  window.addEventListener('pagehide', finish);
  window.addEventListener('beforeunload', finish);

  const destroy = player.destroy;
  return {
    get engine() {
      return player!.engine;
    },
    get element() {
      return player!.element;
    },
    tick: (nowMs) => player!.tick(nowMs),
    destroy: () => {
      finish();
      window.removeEventListener('pagehide', finish);
      window.removeEventListener('beforeunload', finish);
      destroy();
    },
  };
}
