import { mkdtempSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  composeReport,
  problemWhat,
  ProblemReports,
  REPORT_LIMITS,
  REPORT_URL,
  reportBody,
  scrubPaths,
} from './problem-reports';
import type { Problem, ReportAnswers, ReportFacts } from './problem-reports';

const FACTS: ReportFacts = {
  appVersion: '0.1.0-alpha.10',
  system: 'macOS 27.2.0',
  systemVersion: '27.2.0',
  arch: 'arm64',
  electron: '41.0.0',
  chrome: '146.0.0.0',
  node: '24.0.0',
  locale: 'en-GB',
  home: '/Users/sam.tester',
  appPaths: ['/Applications/Vedra Opus.app/Contents/Resources/app.asar'],
  userName: 'sam.tester',
};

const WINDOWS: ReportFacts = {
  ...FACTS,
  system: 'Windows 11',
  home: 'C:\\Users\\Sam',
  appPaths: ['C:\\Users\\Sam\\AppData\\Local\\Programs\\vedra-opus\\resources\\app.asar'],
  userName: 'Sam',
};

const ANSWERS: ReportAnswers = {
  note: 'I had just pressed Undo.',
  name: 'Sam',
  email: 'sam@example.com',
  contactOk: true,
  showNameOnDiscord: false,
};

const problem = (over: Partial<Problem> = {}): Problem => ({
  id: 'abc12345-x',
  kind: 'error',
  place: 'editor',
  at: '2026-12-03T09:00:00.000Z',
  message: "TypeError: Cannot read properties of undefined (reading 'id')",
  stack:
    "TypeError: Cannot read properties of undefined (reading 'id')\n    at TriggerList (file:///Applications/Vedra%20Opus.app/Contents/Resources/app.asar/out/renderer/assets/index.js:1:2345)",
  ...over,
});

describe('a report', () => {
  it('says what the app, the computer and the problem were', () => {
    const text = composeReport(problem(), FACTS);
    expect(text.split('\n').slice(0, 8)).toEqual([
      'Vedra Opus 0.1.0-alpha.10',
      'System: macOS 27.2.0 (27.2.0, arm64)',
      'Electron 41.0.0, Chromium 146.0.0.0, Node 24.0.0',
      'Language: en-GB',
      'Time: 2026-12-03T09:00:00.000Z',
      '',
      'What happened: an error in the editor',
      "TypeError: Cannot read properties of undefined (reading 'id')",
    ]);
    // The stack, without its first line again; the app's folder written as <app>.
    expect(text).toContain(
      '\n\n    at TriggerList (file://<app>/out/renderer/assets/index.js:1:2345)',
    );
    expect(text.match(/TypeError/g)).toHaveLength(1);
  });

  it('takes out the user’s folders and name, on every system', () => {
    expect(
      scrubPaths(
        'Could not open /Users/sam.tester/Documents/Course.vedraopus (sam.tester) or /home/other/x',
        FACTS,
      ),
    ).toBe('Could not open ~/Documents/Course.vedraopus (<user>) or ~/x');
    expect(
      scrubPaths(
        'at C:\\Users\\Sam\\AppData\\Local\\Programs\\vedra-opus\\resources\\app.asar\\out\\main\\index.js:3 ' +
          'and file:///C:/Users/Sam/Desktop/a.png and D:\\Users\\Someone\\b and Sample',
        WINDOWS,
      ),
    ).toBe('at <app>\\out\\main\\index.js:3 and file:///~/Desktop/a.png and ~\\b and Sample');
    // A name too short to tell from other words is left.
    expect(
      scrubPaths('Jo went to /home/jo/x', { home: '/home/jo', appPaths: [], userName: 'jo' }),
    ).toBe('Jo went to ~/x');
  });

  it('lists earlier problems this session, and is cut to the site’s limit', () => {
    const earlier = [
      problem({ id: 'one-111111', at: '2026-12-03T08:58:00.000Z', message: 'First\nmore' }),
      problem({
        id: 'two-222222',
        kind: 'crash',
        place: 'window',
        at: '2026-12-03T08:59:00.000Z',
        message: 'Second',
      }),
    ];
    const text = composeReport(problem(), FACTS, earlier);
    expect(text).toContain(
      "Earlier this session:\n- 08:58:00 error in the editor: First\n- 08:59:00 crash in the editor's window: Second",
    );
    const long = composeReport(problem({ stack: 'x\n'.repeat(40_000) }), FACTS);
    expect(long.length).toBe(REPORT_LIMITS.report);
    expect(long.endsWith('(the rest was cut to keep the report short)')).toBe(true);
    expect(long.startsWith('Vedra Opus 0.1.0-alpha.10')).toBe(true);
  });

  it('is sent with what the author added, and only an address may be emailed', () => {
    const body = reportBody(
      problem({ message: 'Failed: /Users/sam.tester/a.png' }),
      'the report',
      FACTS,
      ANSWERS,
    );
    expect(body).toEqual({
      problem: 'error',
      what: 'Failed: ~/a.png',
      note: 'I had just pressed Undo.',
      report: 'the report',
      appVersion: '0.1.0-alpha.10',
      os: 'macOS 27.2.0',
      name: 'Sam',
      email: 'sam@example.com',
      contactOk: true,
      showNameOnDiscord: false,
    });
    expect(reportBody(problem(), 'r', FACTS, { ...ANSWERS, email: ' ' }).contactOk).toBe(false);
    expect(problemWhat({ message: '\n  Several   words\nsecond line' })).toBe('Several words');
    expect(REPORT_URL).toBe('https://vedra-opus-feedback.vercel.app/api/report');
  });
});

function reports(
  answer: () => Promise<Response> = () =>
    Promise.resolve(Response.json({ ok: true, id: 'REF-1' }, { status: 201 })),
) {
  const folder = join(mkdtempSync(join(tmpdir(), 'vo-reports-')), 'reports');
  const sent: { url: string; body: unknown }[] = [];
  let n = 0;
  let now = new Date('2026-12-03T09:00:00.000Z');
  const store = new ProblemReports({
    folder,
    facts: () => FACTS,
    url: 'http://127.0.0.1:9/api/report',
    send: (url, init) => {
      sent.push({ url, body: JSON.parse(init.body as string) });
      return answer();
    },
    now: () => now,
    newId: () => `problem-${String(++n).padStart(4, '0')}`,
  });
  return { store, folder, sent, setNow: (at: string) => (now = new Date(at)) };
}

describe('the problems of a session', () => {
  it('offers a repeating error once', () => {
    const { store } = reports();
    const input = { kind: 'error', place: 'editor', message: 'Boom' } as const;
    expect(store.record(input, { once: true })?.id).toBe('problem-0001');
    expect(store.record(input, { once: true })).toBeNull();
    // Asked for by the author (an error the app showed): recorded again.
    expect(store.record(input)?.id).toBe('problem-0002');
  });

  it('sends a report once, then forgets it', async () => {
    const { store, sent } = reports();
    store.record({ kind: 'error', place: 'main', message: 'First' });
    const second = store.record({ kind: 'error', place: 'editor', message: 'Second' })!;
    expect(store.report(second.id)).toContain(
      "Earlier this session:\n- 09:00:00 error in the app's main process: First",
    );
    expect(await store.send(second.id, ANSWERS)).toEqual({ ok: true, reference: 'REF-1' });
    expect(sent).toHaveLength(1);
    expect(sent[0]!.url).toBe('http://127.0.0.1:9/api/report');
    expect(sent[0]!.body).toMatchObject({
      problem: 'error',
      what: 'Second',
      note: 'I had just pressed Undo.',
    });
    expect(store.report(second.id)).toBeNull();
    expect(await store.send(second.id, ANSWERS)).toEqual({
      ok: false,
      message: 'That report is no longer here.',
    });
  });

  it('says why a report did not go, and keeps it', async () => {
    const down = reports(() => Promise.reject(new TypeError('fetch failed')));
    const one = down.store.record({ kind: 'error', place: 'editor', message: 'x' })!;
    expect(await down.store.send(one.id, ANSWERS)).toEqual({
      ok: false,
      message: 'The feedback site could not be reached. Check the connection and try again.',
    });
    expect(down.store.report(one.id)).not.toBeNull();

    const refused = reports(() =>
      Promise.resolve(Response.json({ ok: false, error: 'Too many reports' }, { status: 429 })),
    );
    const two = refused.store.record({ kind: 'error', place: 'editor', message: 'x' })!;
    expect(await refused.store.send(two.id, ANSWERS)).toEqual({
      ok: false,
      message: 'The feedback site did not take the report (429). It said: "Too many reports"',
    });
  });

  it('keeps a crash on disk until it is sent or dismissed, for the next start', async () => {
    const { store, folder } = reports();
    const crash = store.record(
      { kind: 'crash', place: 'window', message: 'The window stopped' },
      { keep: true },
    )!;
    expect(readdirSync(folder)).toEqual([`${crash.id}.json`]);

    // The next start: a new session finds it.
    const next = new ProblemReports({
      folder,
      facts: () => FACTS,
      url: 'http://127.0.0.1:9/api/report',
      send: () => Promise.resolve(Response.json({ ok: true, id: 'REF-2' }, { status: 201 })),
      now: () => new Date('2026-12-04T09:00:00.000Z'),
    });
    expect(next.waiting().map((each) => each.id)).toEqual([crash.id]);
    expect(next.report(crash.id)).toContain(
      "What happened: a crash in the editor's window\nThe window stopped",
    );
    expect(await next.send(crash.id, ANSWERS)).toEqual({ ok: true, reference: 'REF-2' });
    expect(readdirSync(folder)).toEqual([]);

    const another = store.record(
      { kind: 'crash', place: 'editor', message: 'Drawn wrong' },
      { keep: true },
    )!;
    store.dismiss(another.id);
    expect(store.waiting()).toEqual([]);
  });

  it('keeps five crashes at most, for two weeks, and ignores files it did not write', () => {
    const { store, folder, setNow } = reports();
    for (let i = 0; i < 7; i++) {
      setNow(`2026-12-03T09:0${i}:00.000Z`);
      store.record({ kind: 'crash', place: 'window', message: `Crash ${i}` }, { keep: true });
    }
    writeFileSync(join(folder, 'notes.txt'), 'mine');
    writeFileSync(join(folder, 'problem-9999.json'), '{"not":"a report"}');
    expect(store.waiting().map((each) => each.message)).toEqual([
      'Crash 6',
      'Crash 5',
      'Crash 4',
      'Crash 3',
      'Crash 2',
    ]);
    expect(readdirSync(folder).sort()).toEqual([
      'notes.txt',
      'problem-0003.json',
      'problem-0004.json',
      'problem-0005.json',
      'problem-0006.json',
      'problem-0007.json',
    ]);
    setNow('2026-12-17T09:03:30.000Z');
    expect(store.waiting().map((each) => each.message)).toEqual(['Crash 6', 'Crash 5', 'Crash 4']);
  });
});
