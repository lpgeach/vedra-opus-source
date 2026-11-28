import { useEffect, useRef } from 'react';
import { t } from '../../shared/strings';
import { editor } from '../project-store';
import type { OpenProject } from '../project-store';
import { Icon } from './icons';
import { BrandMark } from './BrandLockup';
import { PreviewButton } from './Ribbon';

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
    <header className="title-bar" ref={bar} data-testid="title-bar">
      <div className="title-bar-group">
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
              className="icon-button"
              aria-label={t('topBar.redo')}
              title={t('topBar.redo')}
              disabled={!open.history.canRedo}
              onClick={() => open.history.redo()}
            >
              <Icon name="redo" />
            </button>
          </>
        )}
      </div>
      {open ? (
        <input
          className="project-title"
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
      <div className="title-bar-right">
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
