import type { ReportedStatus } from '@eloquent/engine';

/**
 * What a course needs from any LMS standard (plan section 8, Phase 5). The
 * plan's `setCompletion` and `setSuccess` are one call, `setStatus`, because
 * the engine's `reportStatus` already works out both and SCORM 1.2 has a
 * single field for them.
 */
export interface LmsDriver {
  /** Connect. False when there is no LMS to talk to; the course then plays untracked. */
  init(): boolean;
  /** True when the LMS says this is a return visit with saved data. */
  isResuming(): boolean;
  getBookmark(): string;
  setBookmark(location: string): void;
  getSuspendData(): string;
  setSuspendData(data: string): void;
  /** Longest suspend data the standard allows. */
  readonly suspendLimit: number;
  setStatus(status: ReportedStatus): void;
  /** Quiz results (P7). */
  setScore(raw: number, min: number, max: number): void;
  recordInteraction(interaction: LmsInteraction): void;
  commit(): void;
  /** Report the time spent and how the learner left, then disconnect. */
  terminate(sessionSeconds: number, complete: boolean): void;
  /**
   * For standards that keep saved data on a server (xAPI): load it, so the
   * getters above can answer. Called after a successful `init`, before the
   * course mounts. It never rejects.
   */
  ready?(): Promise<void>;
  /** A slide was entered (the first included), for standards that record it. */
  slideEntered?(slide: { id: string; title: string; index: number }): void;
  /** Where to send the learner once they exit, if the LMS said (cmi5's return URL). */
  exitUrl?(): string | null;
}

/** One answered question (P7). */
export interface LmsInteraction {
  id: string;
  type:
    | 'true-false'
    | 'choice'
    | 'fill-in'
    | 'matching'
    | 'performance'
    | 'sequencing'
    | 'likert'
    | 'numeric';
  response: string;
  correct?: string;
  result: 'correct' | 'wrong' | 'unanticipated' | 'neutral';
  /** Seconds the learner took. */
  latency?: number;
}
