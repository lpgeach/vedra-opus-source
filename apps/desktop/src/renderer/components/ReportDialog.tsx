/**
 * Send a Report (docs/briefs/B59-problem-reports.md): a crash or an error, sent to the feedback
 * site only when the author presses Send Report, having seen the report. Main writes the report;
 * this shows it and adds what the author chooses to.
 */
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { ProblemNotice, ReportPreview, ReportSendResult } from '../../shared/ipc';

/**
 * Whether an email address can be one: something, an @, and a domain with a dot. The feedback
 * site checks it properly; this catches a name or a word typed in the field ("test", a tester's
 * first report) before the report goes.
 */
export const looksLikeEmail = (text: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text.trim());

type Stage =
  | { at: 'writing' }
  | { at: 'sending' }
  | { at: 'sent'; reference: string }
  | { at: 'failed'; message: string };

export function ReportDialog({
  problem,
  onClose,
}: {
  problem: ProblemNotice;
  onClose: () => void;
}) {
  const [preview, setPreview] = useState<ReportPreview | null | undefined>(undefined);
  const [note, setNote] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [contactOk, setContactOk] = useState(false);
  const [showName, setShowName] = useState(false);
  const [stage, setStage] = useState<Stage>({ at: 'writing' });
  const [copied, setCopied] = useState(false);
  const reports = window.vedraopus.reports;

  useEffect(() => {
    let live = true;
    void reports.preview(problem.id).then((found) => {
      if (!live) return;
      setPreview(found);
      if (found) {
        setName(found.name);
        setEmail(found.email);
      }
    });
    return () => {
      live = false;
    };
  }, [problem.id, reports]);

  const send = async () => {
    setStage({ at: 'sending' });
    const result: ReportSendResult = await reports
      .send(problem.id, {
        note,
        name,
        email,
        contactOk: contactOk && looksLikeEmail(email),
        showNameOnDiscord: showName,
      })
      .catch(() => ({ ok: false, message: 'The report could not be sent.' }));
    setStage(
      result.ok
        ? { at: 'sent', reference: result.reference }
        : { at: 'failed', message: result.message },
    );
  };

  const dontSend = () => {
    void reports.dismiss(problem.id);
    onClose();
  };

  let body: ReactNode;
  if (preview === undefined) {
    body = <p className="muted">Writing the report…</p>;
  } else if (preview === null) {
    body = (
      <>
        <p>That report is no longer here: it was sent or put aside already.</p>
        <div className="dialog-actions">
          <button type="button" className="primary" onClick={onClose}>
            Close
          </button>
        </div>
      </>
    );
  } else if (stage.at === 'sent') {
    body = (
      <>
        <p data-testid="report-sent" role="status">
          Sent. Thank you. Its reference is{' '}
          <strong className="selectable">{stage.reference}</strong>.
        </p>
        <div className="dialog-actions">
          <button type="button" className="primary" onClick={onClose}>
            Close
          </button>
        </div>
      </>
    );
  } else {
    const busy = stage.at === 'sending';
    const emailWrong = email.trim() !== '' && !looksLikeEmail(email);
    body = (
      <>
        <p className="muted">
          Sending this report helps get the problem fixed. It goes to the Vedra Opus feedback site
          and the testers&apos; Discord. It says what happened and which versions of the app and
          your system you have; nothing from your project is in it.
          {problem.kind === 'crash' && ' Any unsaved work is offered back on the Welcome screen.'}
        </p>
        <label className="field">
          <span>What were you doing? (optional)</span>
          <textarea
            value={note}
            maxLength={5000}
            rows={4}
            disabled={busy}
            onChange={(event) => setNote(event.target.value)}
          />
        </label>
        <div className="report-from">
          <label className="field">
            <span>Name (optional)</span>
            <input
              value={name}
              maxLength={100}
              disabled={busy}
              onChange={(event) => setName(event.target.value)}
            />
          </label>
          <label className="field">
            <span>Email (optional)</span>
            <input
              type="email"
              value={email}
              maxLength={200}
              disabled={busy}
              aria-invalid={emailWrong}
              aria-describedby={emailWrong ? 'report-email-problem' : undefined}
              onChange={(event) => setEmail(event.target.value)}
            />
            {emailWrong && (
              <span className="field-problem" id="report-email-problem">
                That email address doesn&apos;t look right. Correct it, or leave it empty.
              </span>
            )}
          </label>
        </div>
        <label className="check">
          <input
            type="checkbox"
            checked={contactOk && looksLikeEmail(email)}
            disabled={busy || !looksLikeEmail(email)}
            onChange={(event) => setContactOk(event.target.checked)}
          />
          You may email me about this
        </label>
        <label className="check">
          <input
            type="checkbox"
            checked={showName}
            disabled={busy}
            onChange={(event) => setShowName(event.target.checked)}
          />
          Show my name and email on the testers&apos; Discord
        </label>
        <details className="report-details">
          <summary>What is sent</summary>
          <pre className="report-text" data-testid="report-text">
            {preview.report}
          </pre>
        </details>
        {stage.at === 'failed' && (
          <p className="field-problem" role="alert" data-testid="report-failed">
            {stage.message}{' '}
            <button
              type="button"
              onClick={() =>
                void window.vedraopus.clipboard.write(preview.report).then(() => setCopied(true))
              }
            >
              {copied ? 'Copied' : 'Copy Report'}
            </button>
          </p>
        )}
        <div className="dialog-actions">
          <button type="button" disabled={busy} onClick={dontSend}>
            Don&apos;t Send
          </button>
          <button
            type="button"
            className="primary"
            disabled={busy || emailWrong}
            onClick={() => void send()}
          >
            {busy ? 'Sending…' : stage.at === 'failed' ? 'Try Again' : 'Send Report'}
          </button>
        </div>
      </>
    );
  }

  return createPortal(
    <div className="dialog-backdrop" role="presentation">
      <div
        className="dialog report-dialog"
        role="dialog"
        aria-label="Send a Report"
        data-testid="report-dialog"
      >
        <h2>
          {problem.kind === 'crash' ? 'Vedra Opus stopped unexpectedly' : 'Something went wrong'}
        </h2>
        <p className="report-what selectable">{problem.what}</p>
        {body}
      </div>
    </div>,
    document.body,
  );
}

/**
 * Send Report… beside an error the app shows (B59): the message becomes a report, and the
 * dialog opens over whatever showed it.
 */
export function SendReportButton({ message }: { message: string }) {
  const [problem, setProblem] = useState<ProblemNotice | null>(null);
  return (
    <>
      <button
        type="button"
        onClick={() =>
          void window.vedraopus.reports
            .record({ kind: 'error', message, once: false, keep: false })
            .then(setProblem)
        }
      >
        Send Report…
      </button>
      {problem && <ReportDialog problem={problem} onClose={() => setProblem(null)} />}
    </>
  );
}
