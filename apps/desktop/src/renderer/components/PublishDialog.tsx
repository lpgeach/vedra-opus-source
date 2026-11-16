import { serializeProject } from '@eloquent/model';
import { useEffect, useState } from 'react';
import type { OpenProject } from '../project-store';

type Phase =
  | { kind: 'form' }
  | { kind: 'working'; done: number; total: number }
  | { kind: 'done'; folder: string; files: number }
  | { kind: 'failed'; message: string };

/** Publish the project as a web course into a folder the author chooses. */
export function PublishDialog({ open, onClose }: { open: OpenProject; onClose: () => void }) {
  const [title, setTitle] = useState(open.project.title.trim() || 'Course');
  const [folder, setFolder] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase>({ kind: 'form' });
  const working = phase.kind === 'working';

  useEffect(
    () =>
      window.eloquent.events.onPublishProgress(({ done, total }) =>
        setPhase((now) => (now.kind === 'working' ? { kind: 'working', done, total } : now)),
      ),
    [],
  );

  const choose = async () => {
    const chosen = await window.eloquent.publish.chooseFolder();
    if (chosen) setFolder(chosen);
  };

  const publish = async () => {
    if (!folder || !title.trim()) return;
    setPhase({ kind: 'working', done: 0, total: 1 });
    try {
      const result = await window.eloquent.publish.web({
        workspaceId: open.session.workspaceId,
        projectJson: serializeProject(open.history.project),
        folder,
        title: title.trim(),
      });
      setPhase(
        result.status === 'done'
          ? { kind: 'done', folder: result.folder, files: result.files }
          : { kind: 'form' },
      );
    } catch (error) {
      setPhase({ kind: 'failed', message: error instanceof Error ? error.message : String(error) });
    }
  };

  return (
    <div className="dialog-backdrop" role="presentation">
      <div
        className="dialog"
        role="dialog"
        aria-label="Publish to Web"
        data-testid="publish-dialog"
      >
        <h2>Publish to Web</h2>
        <label className="field">
          <span>Course title</span>
          <input
            aria-label="Course title"
            value={title}
            disabled={working}
            onChange={(event) => setTitle(event.target.value)}
          />
        </label>
        <div className="field">
          <span>Output folder</span>
          <span data-testid="publish-folder" className="muted">
            {folder ?? 'None chosen'}
          </span>
          <button type="button" disabled={working} onClick={() => void choose()}>
            Choose folder…
          </button>
        </div>
        {phase.kind === 'working' && (
          <progress
            aria-label="Publishing progress"
            value={phase.done}
            max={Math.max(phase.total, 1)}
          />
        )}
        {phase.kind === 'done' && (
          <p data-testid="publish-result" role="status">
            Published {phase.files} files to {phase.folder}
          </p>
        )}
        {phase.kind === 'failed' && (
          <p data-testid="publish-error" role="alert">
            {phase.message}
          </p>
        )}
        <div className="dialog-actions">
          {phase.kind === 'done' && (
            <button type="button" onClick={() => void window.eloquent.publish.view(phase.folder)}>
              View published course
            </button>
          )}
          {working ? (
            <button type="button" onClick={() => void window.eloquent.publish.cancel()}>
              Cancel publishing
            </button>
          ) : (
            <>
              <button type="button" onClick={onClose}>
                {phase.kind === 'done' ? 'Close' : 'Cancel'}
              </button>
              {phase.kind !== 'done' && (
                <button
                  type="button"
                  disabled={!folder || !title.trim()}
                  onClick={() => void publish()}
                >
                  Publish
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
