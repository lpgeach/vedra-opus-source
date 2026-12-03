import { useEffect, useState } from 'react';
import { Editor } from './components/Editor';
import { ImportCover } from './components/ImportCover';
import { TemplateChooser } from './components/TemplateChooser';
import { ThirdPartyNoticesDialog } from './components/ThirdPartyNoticesDialog';
import { KeyboardShortcutsDialog } from './components/KeyboardShortcutsDialog';
import { AboutDialog } from './components/AboutDialog';
import { SettingsDialog } from './components/SettingsDialog';
import { CommandFinder } from './components/CommandFinder';
import { VersionHistoryDialog } from './components/VersionHistoryDialog';
import { handleCommands } from './commands';
import type { MenuCommand } from './commands';
import { TitleBar } from './components/TitleBar';
import { Welcome } from './components/Welcome';
import { editor, getEditorState, useEditor } from './project-store';
import { stage } from './stage/actions';
import { ReportDialog, SendReportButton } from './components/ReportDialog';
import { watchForProblems } from './problems';
import type { ProblemNotice } from '../shared/ipc';

/** What a test report says happened (Help → Send a Test Report, F5). */
export const TEST_REPORT =
  'Test report: nothing went wrong. Sent from Help → Send a Test Report (F5).';

function isTextField(element: Element | null): boolean {
  return (
    element instanceof HTMLInputElement ||
    element instanceof HTMLTextAreaElement ||
    (element instanceof HTMLElement && element.isContentEditable)
  );
}

/**
 * Cut, copy or paste inside a field. Chromium does not allow the page to run
 * the clipboard's own paste command, so the text comes through main instead
 * and is inserted at the caret.
 */
async function editTextField(command: 'cut' | 'copy' | 'paste'): Promise<void> {
  if (command !== 'paste') {
    document.execCommand(command);
    return;
  }
  const text = await window.vedraopus.clipboard.read();
  if (text) document.execCommand('insertText', false, text);
}

/**
 * Text the author has selected on the page, outside the slide: an error message to copy (B52, a
 * tester's report: "I was unable to select and copy the error"). Copy then copies it, not the
 * selected objects.
 */
function pageTextSelected(): string | null {
  const selection = window.getSelection();
  if (!selection || selection.isCollapsed || selection.toString().trim() === '') return null;
  const node = selection.anchorNode;
  const element = node instanceof Element ? node : node?.parentElement;
  return element?.closest('.stage-slide') ? null : selection.toString();
}

/** The window: the editor when a project is open, the welcome screen when not. */
export function App() {
  const { open, error, templatesOpen, importing } = useEditor();
  // Help → Third-Party Notices…, with or without a project open.
  const [noticesOpen, setNoticesOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [finderOpen, setFinderOpen] = useState(false);
  const [versionsOpen, setVersionsOpen] = useState(false);
  // Crash and error reports (B59): a problem offered in the banner, the one being reported, and
  // crashes waiting from before (a crashed window, an earlier start), offered one at a time.
  const [problem, setProblem] = useState<ProblemNotice | null>(null);
  const [reporting, setReporting] = useState<ProblemNotice | null>(null);
  const [waiting, setWaiting] = useState<ProblemNotice[]>([]);

  useEffect(() => {
    const stop = watchForProblems(setProblem);
    void window.vedraopus.reports.waiting().then(setWaiting);
    return stop;
  }, []);
  const offered = reporting ?? waiting[0] ?? null;

  useEffect(() => {
    const { events, app } = window.vedraopus;
    // From the menu bar, or from the File panel (B20): the same code either way.
    const run = (command: MenuCommand) => {
      // While an import runs, the window is covered: nothing in the menu, or its shortcuts,
      // may start anything else (B7).
      if (editor.isImporting()) return;
      // Edit commands mean one thing while typing in a field and another on
      // the stage. In a field, hand them to the browser's own text editing.
      const typing = isTextField(document.activeElement);
      switch (command) {
        case 'new':
          return void editor.newProject();
        case 'open':
          return void editor.openProject();
        case 'save':
          return void editor.save();
        case 'saveAs':
          return void editor.save(true);
        case 'undo':
          return typing ? void document.execCommand('undo') : stage.undo();
        case 'redo':
          return typing ? void document.execCommand('redo') : stage.redo();
        case 'cut':
          return typing ? void editTextField('cut') : void stage.cut();
        case 'copy': {
          if (typing) return void editTextField('copy');
          // Through the system clipboard: the page's own copy does nothing from a menu command.
          const selected = pageTextSelected();
          return selected !== null
            ? void window.vedraopus.clipboard.write(selected)
            : void stage.copy();
        }
        case 'paste':
          return typing ? void editTextField('paste') : void stage.paste();
        case 'duplicate':
          return typing ? undefined : stage.duplicate();
        case 'delete':
          return typing ? void document.execCommand('delete') : stage.deleteSelection();
        case 'selectAll':
          return typing ? void document.execCommand('selectAll') : stage.selectAll();
        case 'overview':
          return editor.setView('overview');
        case 'slideView':
          return editor.setView('slide');
        case 'newSlide':
          return editor.addSlide();
        case 'publish':
          return editor.setPublishOpen(true);
        case 'translation':
          return editor.setTranslationOpen(true);
        case 'importPowerPoint':
          return void editor.importPowerPoint();
        case 'importStoryline':
          return void editor.importStoryline();
        case 'newFromTemplate':
          return editor.setTemplatesOpen(true);
        case 'saveAsTemplate':
          return editor.setSaveTemplateOpen(true);
        case 'importSlides':
          return void editor.openSlideSource();
        case 'exportHandout':
          return editor.setHandoutOpen(true);
        case 'exportVideo':
          return editor.setVideoOpen(true);
        case 'exportScript':
          return void editor.exportScript();
        case 'exportCourseData':
          return void editor.exportCourseData();
        case 'importReviewComments':
          return void editor.importReviewComments();
        case 'thirdPartyNotices':
          return setNoticesOpen(true);
        case 'keyboardShortcuts':
          return setShortcutsOpen(true);
        case 'testReport':
          // Help → Send a Test Report (F5): a report that says it is a test, to check that
          // reports reach the feedback site. It goes only if the author presses Send (B59).
          return void window.vedraopus.reports
            .record({ kind: 'error', message: TEST_REPORT, once: false, keep: false })
            .then((notice) => notice && setReporting(notice));
        case 'about':
          return setAboutOpen(true);
        case 'settings':
          return setSettingsOpen(true);
        case 'findCommand':
          return setFinderOpen(true);
        case 'versionHistory':
          return setVersionsOpen(getEditorState().open !== null);
        case 'openDemo':
          return void editor.openDemo();
        case 'preview':
          return void editor.preview('project');
        case 'insertTextBox':
          return stage.insertTextBox();
        case 'insertShape':
          return stage.insertShape({ kind: 'rect' }, 'Rectangle');
        case 'insertPicture':
          return void stage.insertPictureFromFile();
        case 'insertButton':
          return stage.insertButton();
      }
    };
    const stopMenu = events.onMenuCommand(run);
    const stopCommands = handleCommands(run);
    const stopImport = events.onImportProgress((progress) => editor.showImportProgress(progress));
    const stopOpen = events.onOpenRequest((path) => {
      if (!editor.isImporting()) void editor.openPath(path);
    });
    const stopPreviewEdit = events.onPreviewEdit((slideId) => editor.editSlide(slideId));
    void app.getLaunchPath().then((path) => {
      if (path) void editor.openPath(path);
    });
    return () => {
      stopMenu();
      stopCommands();
      stopImport();
      stopOpen();
      stopPreviewEdit();
    };
  }, []);

  return (
    <div className="app">
      <TitleBar open={open} />
      {error && (
        <div className="banner" role="alert" data-testid="error">
          <span>{error}</span>
          <span className="banner-actions">
            <SendReportButton message={error} />
            <button onClick={editor.dismissError}>Dismiss</button>
          </span>
        </div>
      )}
      {problem && (
        <div className="banner" role="alert" data-testid="problem">
          <span>Something went wrong: {problem.what}</span>
          <span className="banner-actions">
            <button
              onClick={() => {
                setReporting(problem);
                setProblem(null);
              }}
            >
              Send Report…
            </button>
            <button
              onClick={() => {
                void window.vedraopus.reports.dismiss(problem.id);
                setProblem(null);
              }}
            >
              Dismiss
            </button>
          </span>
        </div>
      )}
      {open ? <Editor open={open} /> : <Welcome />}
      {templatesOpen && <TemplateChooser onClose={() => editor.setTemplatesOpen(false)} />}
      {noticesOpen && <ThirdPartyNoticesDialog onClose={() => setNoticesOpen(false)} />}
      {shortcutsOpen && <KeyboardShortcutsDialog onClose={() => setShortcutsOpen(false)} />}
      {aboutOpen && (
        <AboutDialog
          onClose={() => setAboutOpen(false)}
          onShowNotices={() => setNoticesOpen(true)}
        />
      )}
      {settingsOpen && <SettingsDialog onClose={() => setSettingsOpen(false)} />}
      {finderOpen && <CommandFinder onClose={() => setFinderOpen(false)} />}
      {versionsOpen && <VersionHistoryDialog onClose={() => setVersionsOpen(false)} />}
      {importing && <ImportCover progress={importing} />}
      {offered && (
        <ReportDialog
          key={offered.id}
          problem={offered}
          onClose={() => {
            if (reporting) setReporting(null);
            else setWaiting((list) => list.slice(1));
          }}
        />
      )}
    </div>
  );
}
