/**
 * Crash and error reports (docs/briefs/B59-problem-reports.md). Luke, 2026-12-03: "any crashes or
 * bug reports to have a send report button and for that to be sent to the feedback website".
 *
 * Main writes every report, from what it knows and what the page tells it; nothing is sent until
 * the author presses Send Report, having seen the report. A crash is kept on disk until it is sent
 * or the author says not to, so a crash that closes the app is offered at the next start.
 *
 * This module uses no Electron, so it is tested as it is; `index.ts` gives it the app's facts and
 * Electron's `net.fetch`.
 */
import { mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { ProblemNotice } from '../shared/ipc';
import { FEEDBACK_URL } from './feedback';

/** Where reports go, unless a test gives its own (VEDRAOPUS_REPORT_URL). */
export const REPORT_URL = new URL('api/report', FEEDBACK_URL).toString();

/** A crash: the window or the editor stopped. An error: something failed, and the app went on. */
export type ProblemKind = 'crash' | 'error';
/** Where it happened: the editor's window (its process), the editor's page, or main. */
export type ProblemPlace = 'window' | 'editor' | 'main';

export interface Problem {
  id: string;
  kind: ProblemKind;
  place: ProblemPlace;
  /** When, as an ISO time. */
  at: string;
  /** What happened, as the error said it or Electron reported it. */
  message: string;
  stack?: string;
}

/** What the page or main tells about a problem. */
export type ProblemInput = Omit<Problem, 'id' | 'at'>;

/** The app and the computer, as the report gives them. */
export interface ReportFacts {
  appVersion: string;
  /** "Windows 11", "macOS 15.2.0", "Linux" (`describeSystem`). */
  system: string;
  systemVersion: string;
  arch: string;
  electron: string;
  chrome: string;
  node: string;
  locale: string;
  /** The user's home folder, written as `~`. */
  home: string;
  /** The app's own folders, written as `<app>`. */
  appPaths: string[];
  /** The user's login name, written as `<user>` wherever else it appears. */
  userName: string;
}

/** What the author adds in the dialog. */
export interface ReportAnswers {
  note: string;
  name: string;
  email: string;
  contactOk: boolean;
  showNameOnDiscord: boolean;
}

export type SendResult = { ok: true; reference: string } | { ok: false; message: string };

export const REPORT_LIMITS = {
  /** The report: the feedback site refuses longer. */
  report: 32_000,
  note: 5000,
  /** What happened, in a line. */
  what: 500,
  /** Problems kept waiting on disk, and for how long. */
  waiting: 5,
  waitingDays: 14,
  /** Earlier problems listed in a report. */
  earlier: 10,
} as const;

const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** A folder as it may be written: as it is, with the other slash, and as a file URL writes it. */
function spellings(folder: string): string[] {
  const trimmed = folder.replace(/[\\/]+$/, '');
  if (trimmed.length < 2) return [];
  const forward = trimmed.replace(/\\/g, '/');
  const all = new Set([trimmed, forward, trimmed.replace(/\//g, '\\'), encodeURI(forward)]);
  // Longest first, so a folder is replaced before a shorter spelling of part of it.
  return [...all].sort((a, b) => b.length - a.length);
}

/**
 * The text with the user's folders and name taken out: the app's folders become `<app>`, the
 * home folder `~`, any other user's folder (`/Users/…`, `/home/…`, `C:\Users\…`) `~` too, and
 * the login name `<user>`.
 */
export function scrubPaths(
  text: string,
  facts: Pick<ReportFacts, 'home' | 'appPaths' | 'userName'>,
): string {
  let out = text;
  // The deepest folder first: the app's files may be inside its install folder, or the home folder.
  for (const folder of [...facts.appPaths].sort((a, b) => b.length - a.length)) {
    for (const spelling of spellings(folder)) {
      out = out.replace(new RegExp(escapeRegExp(spelling), 'gi'), '<app>');
    }
  }
  for (const spelling of spellings(facts.home)) {
    out = out.replace(new RegExp(escapeRegExp(spelling), 'gi'), '~');
  }
  out = out.replace(/(?:[A-Za-z]:)?[\\/](?:Users|home)[\\/][^\\/\s'"<>:)]+/gi, '~');
  const name = facts.userName.trim();
  if (name.length >= 3) {
    out = out.replace(new RegExp(`(?<![\\w])${escapeRegExp(name)}(?![\\w])`, 'gi'), '<user>');
  }
  return out;
}

const PLACES: Record<ProblemPlace, string> = {
  window: "the editor's window",
  editor: 'the editor',
  main: "the app's main process",
};

/** What happened, in a line: the dialog's heading and the feedback entry's summary. */
export function problemWhat(problem: Pick<Problem, 'message'>): string {
  const first = problem.message.split(/\r?\n/).find((line) => line.trim()) ?? 'Unknown problem';
  const line = first.replace(/\s+/g, ' ').trim();
  return line.length <= REPORT_LIMITS.what ? line : `${line.slice(0, REPORT_LIMITS.what - 1)}…`;
}

/** The report as it is sent, and as the author sees it first. */
export function composeReport(
  problem: Problem,
  facts: ReportFacts,
  earlier: readonly Problem[] = [],
): string {
  const head = [
    `Vedra Opus ${facts.appVersion}`,
    `System: ${facts.system} (${facts.systemVersion}, ${facts.arch})`,
    `Electron ${facts.electron}, Chromium ${facts.chrome}, Node ${facts.node}`,
    `Language: ${facts.locale}`,
    `Time: ${problem.at}`,
    '',
    `What happened: ${problem.kind === 'crash' ? 'a crash' : 'an error'} in ${PLACES[problem.place]}`,
    problem.message.trim(),
  ];
  const stack = problem.stack?.trim();
  // A stack starts with the message again; it is not given twice.
  const stackLines = stack ? stack.split(/\r?\n/) : [];
  if (stackLines[0] && problem.message.trim().startsWith(stackLines[0].trim())) stackLines.shift();
  const tail: string[] = [];
  const others = earlier.filter((each) => each.id !== problem.id).slice(-REPORT_LIMITS.earlier);
  if (others.length > 0) {
    tail.push('', 'Earlier this session:');
    for (const each of others) {
      tail.push(
        `- ${each.at.slice(11, 19)} ${each.kind} in ${PLACES[each.place]}: ${problemWhat(each)}`,
      );
    }
  }
  const body = stackLines.length > 0 ? ['', ...stackLines] : [];
  let text = scrubPaths([...head, ...body, ...tail].join('\n'), facts);
  if (text.length > REPORT_LIMITS.report) {
    // A long stack is cut, keeping the start, which says where it went wrong.
    const note = '\n… (the rest was cut to keep the report short)';
    text = text.slice(0, REPORT_LIMITS.report - note.length) + note;
  }
  return text;
}

/** The body the feedback site's /api/report takes. */
export function reportBody(
  problem: Problem,
  report: string,
  facts: ReportFacts,
  answers: ReportAnswers,
) {
  const text = (value: string, max: number) => value.trim().slice(0, max);
  const email = text(answers.email, 200);
  return {
    problem: problem.kind,
    what: scrubPaths(problemWhat(problem), facts),
    note: text(answers.note, REPORT_LIMITS.note),
    report,
    appVersion: facts.appVersion,
    os: facts.system,
    name: text(answers.name, 100),
    email,
    contactOk: answers.contactOk && email !== '',
    showNameOnDiscord: answers.showNameOnDiscord,
  };
}

export interface ProblemReportsOptions {
  /** Where crashes wait to be sent (`<userData>/reports`). */
  folder: string;
  facts: () => ReportFacts;
  url: string;
  /** Electron's `net.fetch` in the app. */
  send: (url: string, init: RequestInit) => Promise<Response>;
  now?: () => Date;
  newId?: () => string;
}

const ID = /^[a-z0-9-]{8,40}$/;

/** This session's problems, and the crashes waiting from earlier ones. */
export class ProblemReports {
  /** Every problem this session, in order. */
  private readonly session: Problem[] = [];
  /** Problems this session that are neither sent nor dismissed, by id. */
  private readonly open = new Map<string, Problem>();
  private readonly now: () => Date;
  private readonly newId: () => string;

  constructor(private readonly options: ProblemReportsOptions) {
    this.now = options.now ?? (() => new Date());
    this.newId =
      options.newId ??
      (() => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`);
  }

  /**
   * Records a problem. With `once`, a problem already recorded this session (the same kind, place
   * and message) gives null, so a repeating error is offered only the first time.
   */
  record(input: ProblemInput, options: { once?: boolean; keep?: boolean } = {}): Problem | null {
    const message = input.message.trim() || 'Unknown problem';
    if (
      options.once &&
      this.session.some(
        (each) =>
          each.kind === input.kind && each.place === input.place && each.message === message,
      )
    ) {
      return null;
    }
    const problem: Problem = {
      id: this.newId(),
      kind: input.kind,
      place: input.place,
      at: this.now().toISOString(),
      message,
      ...(input.stack?.trim() ? { stack: input.stack } : {}),
    };
    this.session.push(problem);
    this.open.set(problem.id, problem);
    if (options.keep) this.keep(problem);
    return problem;
  }

  /** Writes a problem to disk at once (a crash may take the app with it), keeping only the newest. */
  keep(problem: Problem): void {
    try {
      mkdirSync(this.options.folder, { recursive: true });
      writeFileSync(join(this.options.folder, `${problem.id}.json`), JSON.stringify(problem));
      const waiting = this.readWaiting();
      for (const old of waiting.slice(REPORT_LIMITS.waiting)) this.forget(old.id);
    } catch (error) {
      console.error('A crash report could not be kept:', error);
    }
  }

  /** The crashes waiting on disk, newest first; any too old are deleted. */
  waiting(): Problem[] {
    const cutoff = this.now().getTime() - REPORT_LIMITS.waitingDays * 24 * 60 * 60 * 1000;
    const kept: Problem[] = [];
    for (const problem of this.readWaiting()) {
      if (Date.parse(problem.at) < cutoff) this.forget(problem.id);
      else kept.push(problem);
    }
    return kept.slice(0, REPORT_LIMITS.waiting);
  }

  private readWaiting(): Problem[] {
    let names: string[];
    try {
      names = readdirSync(this.options.folder);
    } catch {
      return [];
    }
    const found: Problem[] = [];
    for (const name of names) {
      const path = join(this.options.folder, name);
      const id = name.replace(/\.json$/, '');
      if (!name.endsWith('.json') || !ID.test(id)) continue;
      try {
        const raw = JSON.parse(readFileSync(path, 'utf8')) as Partial<Problem>;
        if (
          raw.id === id &&
          (raw.kind === 'crash' || raw.kind === 'error') &&
          (raw.place === 'window' || raw.place === 'editor' || raw.place === 'main') &&
          typeof raw.at === 'string' &&
          typeof raw.message === 'string'
        ) {
          found.push({
            id,
            kind: raw.kind,
            place: raw.place,
            at: raw.at,
            message: raw.message,
            ...(typeof raw.stack === 'string' ? { stack: raw.stack } : {}),
          });
          continue;
        }
      } catch {
        // Unreadable: deleted below.
      }
      // Not a report this app wrote, or damaged: nothing to offer.
      if (statSync(path, { throwIfNoEntry: false })?.isFile()) rmSync(path, { force: true });
    }
    return found.sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0));
  }

  /** What the page is told of a problem: what happened in a line, without the user's folders. */
  notice(problem: Problem): ProblemNotice {
    return {
      id: problem.id,
      kind: problem.kind,
      what: scrubPaths(problemWhat(problem), this.options.facts()),
    };
  }

  /** A problem this session, or one waiting from an earlier one. */
  find(id: string): Problem | undefined {
    return (
      this.open.get(id) ?? (ID.test(id) ? this.waiting().find((each) => each.id === id) : undefined)
    );
  }

  /** The report for a problem, exactly as it would be sent. */
  report(id: string): string | null {
    const problem = this.find(id);
    if (!problem) return null;
    // The problems before it this session (none for a crash from an earlier session).
    const index = this.session.findIndex((each) => each.id === id);
    return composeReport(
      problem,
      this.options.facts(),
      index > 0 ? this.session.slice(0, index) : [],
    );
  }

  /** The author chose not to send it: it is not offered again. */
  dismiss(id: string): void {
    this.open.delete(id);
    if (ID.test(id)) this.forget(id);
  }

  private forget(id: string): void {
    rmSync(join(this.options.folder, `${id}.json`), { force: true });
  }

  /** Sends the report to the feedback site; once it has gone, it is not offered again. */
  async send(id: string, answers: ReportAnswers): Promise<SendResult> {
    const problem = this.find(id);
    const report = this.report(id);
    if (!problem || report === null)
      return { ok: false, message: 'That report is no longer here.' };
    const body = reportBody(problem, report, this.options.facts(), answers);
    let response: Response;
    try {
      response = await this.options.send(this.options.url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(20_000),
      });
    } catch {
      return {
        ok: false,
        message: 'The feedback site could not be reached. Check the connection and try again.',
      };
    }
    const answer = (await response.json().catch(() => null)) as {
      ok?: unknown;
      id?: unknown;
      error?: unknown;
    } | null;
    if (response.ok && answer?.ok === true && typeof answer.id === 'string') {
      this.dismiss(id);
      return { ok: true, reference: answer.id };
    }
    const said =
      typeof answer?.error === 'string' ? ` It said: "${answer.error.slice(0, 200)}"` : '';
    return {
      ok: false,
      message: `The feedback site did not take the report (${response.status}).${said}`,
    };
  }
}
