import { useEffect, useId, useRef, useState } from 'react';
import type { CSSProperties, KeyboardEvent as ReactKeyboardEvent } from 'react';
import type { RecentFile } from '../../shared/ipc';
import { ariaKeys, showKeys } from '../../shared/shortcuts';
import { t } from '../../shared/strings';
import { runCommand } from '../commands';
import type { MenuCommand } from '../commands';
import { editor } from '../project-store';
import { IS_MAC } from './MenuPanel';
import { popupPlace } from './popover';

interface FileItem {
  command: MenuCommand;
  /** The menu's own name for it. */
  label: string;
  /** One line saying what it does. */
  about: string;
  accelerator?: string;
}

/** The columns, in the language shown now. */
const columns = (): readonly { title: string; items: readonly FileItem[] }[] => [
  {
    title: t('file.project'),
    items: [
      {
        command: 'new',
        label: t('menu.file.new'),
        about: t('file.new.about'),
        accelerator: 'CmdOrCtrl+N',
      },
      {
        command: 'open',
        label: t('menu.file.open'),
        about: t('file.open.about'),
        accelerator: 'CmdOrCtrl+O',
      },
      {
        command: 'newFromTemplate',
        label: t('menu.file.newFromTemplate'),
        about: t('file.newFromTemplate.about'),
      },
      {
        command: 'save',
        label: t('menu.file.save'),
        about: t('file.save.about'),
        accelerator: 'CmdOrCtrl+S',
      },
      {
        command: 'saveAs',
        label: t('menu.file.saveAs'),
        about: t('file.saveAs.about'),
        accelerator: 'CmdOrCtrl+Shift+S',
      },
      {
        command: 'versionHistory',
        label: t('menu.file.versionHistory'),
        about: t('file.versionHistory.about'),
      },
      {
        command: 'saveAsTemplate',
        label: t('menu.file.saveAsTemplate'),
        about: t('file.saveAsTemplate.about'),
      },
    ],
  },
  {
    title: t('file.bringIn'),
    items: [
      {
        command: 'importPowerPoint',
        label: t('menu.file.importPowerPoint'),
        about: t('file.importPowerPoint.about'),
      },
      {
        command: 'importStoryline',
        label: t('menu.file.importStoryline'),
        about: t('file.importStoryline.about'),
      },
      {
        command: 'importReviewComments',
        label: t('menu.file.importReviewComments'),
        about: t('file.importReviewComments.about'),
      },
      {
        command: 'importSlides',
        label: t('menu.file.importSlides'),
        about: t('file.importSlides.about'),
      },
    ],
  },
  {
    title: t('file.share'),
    items: [
      {
        command: 'publish',
        label: t('menu.file.publish'),
        about: t('file.publish.about'),
        accelerator: 'F10',
      },
      {
        command: 'exportHandout',
        label: t('menu.file.exportHandout'),
        about: t('file.exportHandout.about'),
      },
      {
        command: 'exportVideo',
        label: t('menu.file.exportVideo'),
        about: t('file.exportVideo.about'),
      },
      {
        command: 'exportScript',
        label: t('menu.file.exportScript'),
        about: t('file.exportScript.about'),
      },
      {
        command: 'exportCourseData',
        label: t('menu.file.exportCourseData'),
        about: t('file.exportCourseData.about'),
      },
      {
        command: 'translation',
        label: t('menu.file.translation'),
        about: t('file.translation.about'),
      },
    ],
  },
];

/** The folder a recent project is in, to tell two of the same name apart. */
function folderOf(path: string): string {
  return path.replace(/[\\/][^\\/]*$/, '');
}

/**
 * File (docs/briefs/B20-file-panel.md): a button before the ribbon's tabs, opening a panel as big
 * as its contents. Each command does what its menu item does (`runCommand`), with a line saying
 * what that is; then the recent projects and Settings….
 */
export function FilePanel() {
  const [place, setPlace] = useState<CSSProperties | null>(null);
  const [recent, setRecent] = useState<RecentFile[]>([]);
  const wrapper = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const id = useId();
  const open = place !== null;

  const close = (refocus: boolean) => {
    setPlace(null);
    if (refocus) button.current?.focus();
  };

  useEffect(() => {
    if (!open) return;
    void window.vedraopus.project.listRecent().then(setRecent);
    panel.current?.querySelector<HTMLButtonElement>('button')?.focus();
    const onPointerDown = (event: PointerEvent) => {
      if (!wrapper.current?.contains(event.target as Node)) close(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [open]);

  const choose = (command: MenuCommand) => {
    close(false);
    runCommand(command);
  };

  /** Up and down a column, and across to the next column's nearest item. */
  const onKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.stopPropagation();
      close(true);
      return;
    }
    const arrows = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
    if (!arrows.includes(event.key)) return;
    const columns = [...(panel.current?.querySelectorAll('.file-column') ?? [])].map((column) => [
      ...column.querySelectorAll<HTMLButtonElement>('button'),
    ]);
    const column = columns.findIndex((each) => each.includes(document.activeElement as never));
    if (column < 0) return;
    const row = columns[column]!.indexOf(document.activeElement as HTMLButtonElement);
    event.preventDefault();
    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      const items = columns[column]!;
      const next = (row + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
      items[next]?.focus();
    } else {
      const step = event.key === 'ArrowRight' ? 1 : -1;
      const target = columns[(column + step + columns.length) % columns.length]!;
      target[Math.min(row, target.length - 1)]?.focus();
    }
  };

  return (
    <div className="file-menu" ref={wrapper}>
      <button
        ref={button}
        className="file-button"
        aria-haspopup="dialog"
        aria-expanded={open}
        data-testid="file-button"
        onClick={() => (open ? close(false) : setPlace(popupPlace(button)))}
      >
        {t('file.button')}
      </button>
      {place && (
        <div
          ref={panel}
          className="file-panel"
          role="dialog"
          aria-label={t('file.panel')}
          data-testid="file-panel"
          style={place}
          onKeyDown={onKeyDown}
        >
          {columns().map((column, index) => (
            <section
              key={column.title}
              className="file-column"
              aria-labelledby={`${id}-column-${index}`}
            >
              <h3 id={`${id}-column-${index}`}>{column.title}</h3>
              {column.items.map((item) => (
                <button
                  key={item.command}
                  className="file-item"
                  aria-describedby={`${id}-${item.command}`}
                  aria-keyshortcuts={
                    item.accelerator ? ariaKeys(item.accelerator, IS_MAC) : undefined
                  }
                  onClick={() => choose(item.command)}
                >
                  <span className="file-item-name">{item.label}</span>
                  {item.accelerator && (
                    <kbd className="file-item-keys" aria-hidden="true">
                      {showKeys(item.accelerator, IS_MAC)}
                    </kbd>
                  )}
                  <span className="file-item-about" aria-hidden="true" id={`${id}-${item.command}`}>
                    {item.about}
                  </span>
                </button>
              ))}
            </section>
          ))}
          <section className="file-column file-recent" aria-labelledby={`${id}-recent`}>
            <h3 id={`${id}-recent`}>{t('file.recent')}</h3>
            {recent.length === 0 && <p className="file-item-about">{t('file.noRecent')}</p>}
            {recent.map((file, index) => (
              <button
                key={file.path}
                className="file-item"
                aria-describedby={`${id}-recent-${index}`}
                title={file.path}
                onClick={() => {
                  close(false);
                  void editor.openPath(file.path);
                }}
              >
                <span className="file-item-name">{file.name}</span>
                <span className="file-item-about" aria-hidden="true" id={`${id}-recent-${index}`}>
                  {folderOf(file.path)}
                </span>
              </button>
            ))}
            <button
              className="file-item file-settings"
              aria-describedby={`${id}-settings`}
              aria-keyshortcuts={ariaKeys('CmdOrCtrl+,', IS_MAC)}
              onClick={() => choose('settings')}
            >
              <span className="file-item-name">{t('menu.settings')}</span>
              <kbd className="file-item-keys" aria-hidden="true">
                {showKeys('CmdOrCtrl+,', IS_MAC)}
              </kbd>
              <span className="file-item-about" aria-hidden="true" id={`${id}-settings`}>
                {t('file.settings.about')}
              </span>
            </button>
          </section>
        </div>
      )}
    </div>
  );
}
