import { reportStatus } from '@eloquent/engine';
import type { Project } from '@eloquent/model';
import { mountPlayer } from '../player';
import type { Player, PlayerOptions } from '../player';
import type { LmsDriver } from './driver';
import { scorm12Driver } from './scorm12';
import { decodeSession, encodeSession } from './suspend';

export interface StartOptions extends Omit<PlayerOptions, 'restore'> {
  /** Which LMS standard to report to; leave out for a course on a web page. */
  lms?: 'scorm12';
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
  const driver: LmsDriver | null = options.lms === 'scorm12' ? scorm12Driver(window, warn) : null;
  const connected = driver?.init() ?? false;
  const restore =
    connected && driver!.isResuming() ? decodeSession(project, driver!.getSuspendData()) : null;
  const started = window.performance.now();
  let player: Player | null = null;
  let lastDropped = '';

  const save = (commit: boolean) => {
    const engine = player?.engine;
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
    onSlideChange: (state) => {
      save(true);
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
  // The first slide is entered before anything listens: save where the learner starts.
  save(true);

  let finished = false;
  const finish = () => {
    if (finished || !connected || !driver) return;
    finished = true;
    save(false);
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
