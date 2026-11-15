import { useEffect } from 'react';
import { Editor } from './components/Editor';
import { Welcome } from './components/Welcome';
import { editor, useEditor } from './project-store';

/** The window: the editor when a project is open, the welcome screen when not. */
export function App() {
  const { open, error } = useEditor();

  useEffect(() => {
    const { events, app } = window.eloquent;
    const stopMenu = events.onMenuCommand((command) => {
      if (command === 'new') void editor.newProject();
      else if (command === 'open') void editor.openProject();
      else if (command === 'save') void editor.save();
      else if (command === 'saveAs') void editor.save(true);
      else if (command === 'overview') editor.setView('overview');
      else if (command === 'slideView') editor.setView('slide');
      else editor.addSlide();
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
    <div className="app">
      {error && (
        <div className="banner" role="alert" data-testid="error">
          <span>{error}</span>
          <button onClick={editor.dismissError}>Dismiss</button>
        </div>
      )}
      {open ? <Editor open={open} /> : <Welcome />}
    </div>
  );
}
