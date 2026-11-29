import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { t } from '../../shared/strings';
import { editor } from '../project-store';
import type { OpenProject } from '../project-store';
import { Icon } from './icons';
import { BrandMark } from './BrandLockup';
import { PreviewButton } from './Ribbon';
import { IS_MAC, MenuPanel } from './MenuPanel';
import { runCommand } from '../commands';
import { stepWords } from '../step-words';

/** How many recent steps the list beside Undo offers (B23). */
const RECENT_STEPS = 15;

/** `rgb(r, g, b)` as `#rrggbb`; null for anything else. */
export function toHex(rgb: string): string | null {
  const parts = /^rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(rgb);
  if (!parts) return null;
  return `#${parts
    .slice(1, 4)
    .map((value) => Number(value).toString(16).padStart(2, '0'))
    .join('')}`;
}

/**
 * The window's one bar at the top (docs/briefs/B1-title-bar.md): the menu,
 * the common commands, the project's title and the views. Preview and Publish are at the
 * end of the ribbon's tab row (B17). The
 * system's own buttons sit at its end; the bar is the window's handle.
 */
export function TitleBar({ open }: { open: OpenProject | null }) {
  const bar = useRef<HTMLElement>(null);
  const left = useRef<HTMLDivElement>(null);
  const right = useRef<HTMLDivElement>(null);
  // The course's title sits at the window's centre (Luke, 2026-11-28), as wide as the room on
  // its nearer side allows, up to 420 px; when centring would leave it narrower than 160 px, it
  // fills the space between the two sides instead, rather than run into a button.
  const [centredWidth, setCentredWidth] = useState<number | null>(null);
  // The list of recent steps beside Undo (B23), where it opened.
  const [stepsAt, setStepsAt] = useState<{ x: number; y: number } | null>(null);
  useLayoutEffect(() => {
    if (!open) return;
    const measure = () => {
      // The sides' boxes fill their grid columns, so measure the buttons in them.
      const edges = (side: HTMLElement | null) =>
        [...(side?.children ?? [])].map((child) => child.getBoundingClientRect());
      const leftEdge = Math.max(0, ...edges(left.current).map((box) => box.right));
      const rightEdge = Math.min(window.innerWidth, ...edges(right.current).map((box) => box.left));
      const middle = window.innerWidth / 2;
      const room = 2 * (Math.min(middle - leftEdge, rightEdge - middle) - 12);
      setCentredWidth(room >= 160 ? Math.min(420, Math.floor(room)) : null);
    };
    measure();
    const sides = new ResizeObserver(measure);
    for (const element of [bar.current, left.current, right.current]) {
      if (element) sides.observe(element);
    }
    window.addEventListener('resize', measure);
    return () => {
      sides.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [open]);

  // The window's own buttons take the bar's colours, now and whenever the theme changes.
  useEffect(() => {
    const send = () => {
      const element = bar.current;
      if (!element) return;
      const style = getComputedStyle(element);
      const color = toHex(style.backgroundColor);
      const symbolColor = toHex(style.color);
      if (color && symbolColor)
        void window.vedraopus.app.setTitleBarColours({ color, symbolColor });
    };
    send();
    const themes = new MutationObserver(send);
    themes.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    const system = window.matchMedia('(prefers-color-scheme: dark)');
    system.addEventListener('change', send);
    return () => {
      themes.disconnect();
      system.removeEventListener('change', send);
    };
  }, []);

  const showMenu = (button: HTMLButtonElement) => {
    const at = button.getBoundingClientRect();
    void window.vedraopus.app.showMenu({ x: Math.round(at.left), y: Math.round(at.bottom) });
  };

  return (
    // Windows and Linux draw the window's own buttons over the bar in its colour: there the bar
    // keeps a solid colour, so they match (B48's glass is clear only on a Mac).
    <header
      className={IS_MAC ? 'title-bar' : 'title-bar title-bar-solid'}
      ref={bar}
      data-testid="title-bar"
    >
      <div className="title-bar-group" ref={left}>
        {/* The app's mark, left of the menu (B45). */}
        <BrandMark />
        <button
          className="icon-button"
          aria-label={t('titleBar.menu')}
          title={t('titleBar.menu')}
          aria-haspopup="menu"
          onClick={(event) => showMenu(event.currentTarget)}
        >
          <Icon name="menu" />
        </button>
        {open && (
          <>
            <span className="title-bar-divider" aria-hidden="true" />
            <button
              className="icon-button"
              aria-label={t('topBar.save')}
              title={t('topBar.save')}
              onClick={() => void editor.save()}
            >
              <Icon name="save" />
            </button>
            <button
              className="icon-button"
              aria-label={t('topBar.undo')}
              title={t('topBar.undo')}
              disabled={!open.history.canUndo}
              onClick={() => open.history.undo()}
            >
              <Icon name="undo" />
            </button>
            <button
              className="icon-button title-bar-steps"
              aria-label={t('topBar.recentSteps')}
              title={t('topBar.recentSteps')}
              aria-haspopup="menu"
              aria-expanded={stepsAt !== null}
              disabled={!open.history.canUndo}
              data-testid="recent-steps"
              onClick={(event) => {
                const box = event.currentTarget.getBoundingClientRect();
                setStepsAt(stepsAt ? null : { x: Math.round(box.left), y: Math.round(box.bottom) });
              }}
            >
              <Icon name="chevronDown" size={12} />
            </button>
            <button
              className="icon-button"
              aria-label={t('topBar.redo')}
              title={t('topBar.redo')}
              disabled={!open.history.canRedo}
              onClick={() => open.history.redo()}
            >
              <Icon name="redo" />
            </button>
            {/* Whether the project is saved (B23). */}
            <span className="title-bar-saved" data-testid="save-state">
              {open.session.sourcePath === null
                ? t('topBar.notSavedYet')
                : open.session.dirty
                  ? t('topBar.unsaved')
                  : t('topBar.saved')}
            </span>
            {stepsAt && (
              <MenuPanel
                at={stepsAt}
                label={t('topBar.recentStepsMenu')}
                testId="recent-steps-menu"
                onClose={() => setStepsAt(null)}
                // Choosing a step undoes it and every step after it.
                entries={open.history.undoLabels.slice(0, RECENT_STEPS).map((label, index) => ({
                  label: stepWords(label),
                  onChoose: () => {
                    for (let step = 0; step <= index; step++) open.history.undo();
                  },
                }))}
              />
            )}
          </>
        )}
      </div>
      {open ? (
        <input
          className={centredWidth === null ? 'project-title' : 'project-title centred'}
          style={centredWidth === null ? undefined : { width: centredWidth }}
          data-testid="project-title"
          aria-label={t('topBar.projectTitle')}
          spellCheck={false}
          value={open.project.title}
          onChange={(event) =>
            open.history.execute('project.rename', { title: event.target.value })
          }
        />
      ) : (
        <span />
      )}
      <div className="title-bar-right" ref={right}>
        {/* Preview and Publish, top right, in the same place whatever the ribbon shows (Luke,
            2026-11-28); then, apart, Help, Feedback and Donate. */}
        {open && (
          <>
            <PreviewButton />
            <button
              className="ribbon-publish"
              onClick={() => editor.setPublishOpen(true)}
              data-testid="publish-button"
            >
              <Icon name="publish" size={16} />
              <span>{t('ribbon.publish')}</span>
            </button>
            <span className="title-bar-divider" aria-hidden="true" />
          </>
        )}
        {/* Help (B32), Feedback (B29) and Donate (B9): on the Welcome screen and in the editor
            alike, whichever ribbon tab is showing. Help opens the help in the browser (B45). */}
        {/* Find a Command or Slide (B24), before Help. */}
        <button
          className="icon-button"
          data-testid="find-command"
          aria-label={t('finder.button')}
          aria-keyshortcuts={IS_MAC ? 'Meta+K' : 'Control+K'}
          title={`${t('finder.button')} (${IS_MAC ? '⌘K' : 'Ctrl+K'})`}
          onClick={() => runCommand('findCommand')}
        >
          <Icon name="find" />
        </button>
        <button
          className="top-bar-button quiet"
          data-testid="help"
          title={t('titleBar.helpHint')}
          onClick={() => void window.vedraopus.app.openHelp()}
        >
          {t('titleBar.help')}
        </button>
        <button
          className="top-bar-button quiet"
          data-testid="feedback"
          title={t('titleBar.feedbackHint')}
          onClick={() => void window.vedraopus.app.sendFeedback()}
        >
          {t('titleBar.feedback')}
        </button>
        <button
          className="top-bar-button donate-button"
          data-testid="donate"
          title={t('titleBar.donateHint')}
          onClick={() => void window.vedraopus.app.donate()}
        >
          {t('titleBar.donate')}
        </button>
      </div>
    </header>
  );
}
