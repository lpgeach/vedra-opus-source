import { useEffect, useState } from 'react';
import type { AppInfo, RecentFile, RecoverableProject } from '../../shared/ipc';
import { editor } from '../project-store';

/** What the window shows with no project open: start one, open one, or pick up where a crash left off. */
export function Welcome() {
  const [info, setInfo] = useState<AppInfo | null>(null);
  const [recent, setRecent] = useState<RecentFile[]>([]);
  const [recoverable, setRecoverable] = useState<RecoverableProject[]>([]);

  useEffect(() => {
    const { app, project } = window.vedraopus;
    void app.getInfo().then(setInfo);
    void project.listRecent().then(setRecent);
    void project.listRecoverable().then(setRecoverable);
  }, []);

  const discard = async (workspaceId: string) => {
    await window.vedraopus.project.discardRecovery(workspaceId);
    setRecoverable((list) => list.filter((each) => each.workspaceId !== workspaceId));
  };

  return (
    <main className="welcome">
      <h1>Vedra Opus</h1>
      <p>eLearning authoring for Linux, macOS and Windows.</p>
      <div className="actions">
        <button className="primary" onClick={() => void editor.newProject()}>
          New Project
        </button>
        <button onClick={() => void editor.openProject()}>Open…</button>
      </div>

      {recoverable.length > 0 && (
        <section className="card" data-testid="recovery">
          <h2>Recovered projects</h2>
          <p className="muted">
            Vedra Opus did not close properly. These projects had unsaved changes.
          </p>
          <ul>
            {recoverable.map((each) => (
              <li key={each.workspaceId}>
                <span>
                  <strong>{each.title}</strong>
                  <span className="muted"> · {new Date(each.modifiedAt).toLocaleString()}</span>
                </span>
                <span className="actions">
                  <button onClick={() => void editor.recover(each.workspaceId)}>Recover</button>
                  <button onClick={() => void discard(each.workspaceId)}>Discard</button>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {recent.length > 0 && (
        <section className="card" data-testid="recent">
          <h2>Recent</h2>
          <ul>
            {recent.map((file) => (
              <li key={file.path}>
                <button
                  className="link"
                  title={file.path}
                  onClick={() => void editor.openPath(file.path)}
                >
                  {file.name}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <p className="muted" data-testid="app-info">
        {info ? `Version ${info.version} · ${info.platform}` : 'Starting…'}
      </p>
    </main>
  );
}
