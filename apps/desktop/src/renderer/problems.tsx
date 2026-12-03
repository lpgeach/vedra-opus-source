/**
 * Problems in the editor (docs/briefs/B59-problem-reports.md): errors nothing caught, offered in
 * the banner with Send Report; and an editor that cannot draw, which used to leave the window
 * blank, shown as a page with Send Report and Reload.
 */
import { Component, useEffect, useRef, useState } from 'react';
import type { ErrorInfo, ReactNode } from 'react';
import type { ProblemNotice } from '../shared/ipc';
import { ReportDialog } from './components/ReportDialog';

/** Messages that are no problem: the browser's own notices, and errors from pages it cannot see into. */
const NOT_PROBLEMS = [/^ResizeObserver loop/i, /^Script error\.?$/i];

/** An error's message and stack, whatever was thrown. */
export function describeError(value: unknown): { message: string; stack?: string } {
  if (value instanceof Error) {
    return { message: `${value.name}: ${value.message}`, stack: value.stack };
  }
  if (typeof value === 'string') return { message: value };
  try {
    return { message: `Thrown: ${JSON.stringify(value)}` };
  } catch {
    return { message: `Thrown: ${String(value)}` };
  }
}

/**
 * Tells main of every error in the page that nothing caught, and of main's own (`event:problem`);
 * `onProblem` is called with each to offer, once each.
 */
export function watchForProblems(onProblem: (problem: ProblemNotice) => void): () => void {
  const report = (value: unknown) => {
    const { message, stack } = describeError(value);
    if (NOT_PROBLEMS.some((pattern) => pattern.test(message))) return;
    void window.vedraopus.reports
      .record({
        kind: 'error',
        message: message.slice(0, 10_000),
        stack: stack?.slice(0, 100_000),
        once: true,
        keep: false,
      })
      .then((problem) => {
        if (problem) onProblem(problem);
      })
      // Never an error of its own: that would be reported again.
      .catch(() => undefined);
  };
  const onError = (event: ErrorEvent) => report(event.error ?? event.message);
  const onRejection = (event: PromiseRejectionEvent) => report(event.reason);
  window.addEventListener('error', onError);
  window.addEventListener('unhandledrejection', onRejection);
  const stopMain = window.vedraopus.events.onProblem(onProblem);
  return () => {
    window.removeEventListener('error', onError);
    window.removeEventListener('unhandledrejection', onRejection);
    stopMain();
  };
}

/** In place of the editor, when it could not draw. */
function ProblemPage({ error, componentStack }: { error: unknown; componentStack: () => string }) {
  const [problem, setProblem] = useState<ProblemNotice | null>(null);
  const [reporting, setReporting] = useState(false);
  const recorded = useRef(false);
  useEffect(() => {
    if (recorded.current) return;
    recorded.current = true;
    const { message, stack } = describeError(error);
    const where = componentStack().trim();
    void window.vedraopus.reports
      .record({
        kind: 'crash',
        message: message.slice(0, 10_000),
        stack: `${stack ?? ''}${where ? `\n\nIn the editor:\n${where}` : ''}`.slice(0, 100_000),
        once: false,
        // Kept until sent or put aside: Reload offers it again.
        keep: true,
      })
      .then(setProblem)
      .catch(() => undefined);
  }, [error, componentStack]);
  return (
    <main className="problem-page" data-testid="problem-page">
      <h1>Something went wrong</h1>
      <p>
        The editor stopped because of a problem. Your work is kept: reload to carry on, and any
        unsaved work is offered back.
      </p>
      {problem && <p className="problem-what">{problem.what}</p>}
      <div className="dialog-actions">
        <button type="button" disabled={!problem} onClick={() => setReporting(true)}>
          Send Report…
        </button>
        <button
          type="button"
          className="primary"
          onClick={() => void window.vedraopus.reports.reloadWindow()}
        >
          Reload
        </button>
      </div>
      {problem && reporting && (
        <ReportDialog problem={problem} onClose={() => setReporting(false)} />
      )}
    </main>
  );
}

/** Around the whole editor: an error while drawing shows the problem page, not a blank window. */
export class ProblemBoundary extends Component<
  { children: ReactNode },
  { failed: boolean; error: unknown }
> {
  override state = { failed: false, error: undefined as unknown };
  private stack = '';

  static getDerivedStateFromError(error: unknown) {
    return { failed: true, error };
  }

  override componentDidCatch(_error: unknown, info: ErrorInfo) {
    this.stack = info.componentStack ?? '';
  }

  override render() {
    if (!this.state.failed) return this.props.children;
    return <ProblemPage error={this.state.error} componentStack={() => this.stack} />;
  }
}
