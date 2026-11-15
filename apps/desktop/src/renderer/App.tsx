import { useEffect, useState } from 'react';
import type { AppInfo, RecentFile, RecoverableProject } from '../shared/ipc';
import { assetUrl, editor, useEditor } from './project-store';
import type { OpenProject } from './project-store';

/**
 * Placeholder screens that exercise project files end to end: a welcome screen
 * and a summary of the open project. The real editor layout replaces the
 * summary in P2.1.
 */
export function App() {
  const { open, error } = useEditor();

  useEffect(() => {
    const { events, app } = window.eloquent;
    const stopMenu = events.onMenuCommand((command) => {
      if (command === 'new') void editor.newProject();
      else if (command === 'open') void editor.openProject();
      else void editor.save(command === 'saveAs');
    });
    const stopOpen = events.onOpenRequest((path) => void editor.openPath(path));
    void app.getLaunchPath().then((path) => {
      if (path) void editor.openPath(path);
    });
    return () => {
      stopMenu();
      stopOpen();
    };
  }, []);

  return (
    <>
      {error && (
        <div className="banner" role="alert" data-testid="error">
          <span>{error}</span>
          <button onClick={editor.dismissError}>Dismiss</button>
        </div>
      )}
      {open ? <ProjectSummary open={open} /> : <Welcome />}
    </>
  );
}

function Welcome() {
  const [info, setInfo] = useState<AppInfo | null>(null);
  const [recent, setRecent] = useState<RecentFile[]>([]);
  const [recoverable, setRecoverable] = useState<RecoverableProject[]>([]);

  useEffect(() => {
    const { app, project } = window.eloquent;
    void app.getInfo().then(setInfo);
    void project.listRecent().then(setRecent);
    void project.listRecoverable().then(setRecoverable);
  }, []);

  const discard = async (workspaceId: string) => {
    await window.eloquent.project.discardRecovery(workspaceId);
    setRecoverable((list) => list.filter((each) => each.workspaceId !== workspaceId));
  };

  return (
    <main className="welcome">
      <h1>Eloquent</h1>
      <p>eLearning authoring for Linux, macOS and Windows.</p>
      <div className="actions">
        <button className="primary" onClick={() => void editor.newProject()}>
          New Project
        </button>
        <button onClick={() => void editor.openProject()}>Open…</button>
      </div>

      {recoverable.length > 0 && (
        <section className="panel" data-testid="recovery">
          <h2>Recovered projects</h2>
          <p className="muted">
            Eloquent did not close properly. These projects had unsaved changes.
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
        <section className="panel" data-testid="recent">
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

function ProjectSummary({ open }: { open: OpenProject }) {
  const { history, project, session } = open;
  const slideCount = project.scenes.reduce((count, scene) => count + scene.slides.length, 0);
  const assets = Object.entries(project.assets);

  return (
    <main className="summary">
      <label>
        Project title
        <input
          data-testid="project-title"
          value={project.title}
          onChange={(event) => history.execute('project.rename', { title: event.target.value })}
        />
      </label>
      <p className="muted" data-testid="project-status">
        {project.scenes.length} scene(s) · {slideCount} slide(s) ·{' '}
        {session.dirty ? 'Unsaved changes' : 'Saved'}
        {session.sourcePath ? ` · ${session.sourcePath}` : ''}
      </p>

      <div className="actions">
        <button className="primary" onClick={() => void editor.save()}>
          Save
        </button>
        <button onClick={() => void editor.save(true)}>Save As…</button>
        <button onClick={() => void editor.importAssets()}>Import Media…</button>
        <button disabled={!history.canUndo} onClick={() => history.undo()}>
          Undo
        </button>
        <button disabled={!history.canRedo} onClick={() => history.redo()}>
          Redo
        </button>
      </div>

      <section className="panel">
        <h2>Media</h2>
        {assets.length === 0 && <p className="muted">Nothing imported yet.</p>}
        <ul data-testid="assets">
          {assets.map(([hash, meta]) => (
            <li key={hash}>
              {meta.kind === 'image' && (
                <img className="thumb" src={assetUrl(session, hash)} alt={meta.fileName} />
              )}
              <span>
                {meta.fileName}
                <span className="muted">
                  {' '}
                  · {meta.width && meta.height ? `${meta.width}×${meta.height} · ` : ''}
                  {meta.byteLength.toLocaleString()} bytes
                </span>
              </span>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
