import { slideSearchText } from '@vedraopus/model';
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { MenuItemInfo } from '../../shared/ipc';
import { t } from '../../shared/strings';
import { editor, getEditorState, slideNumbers, useEditor } from '../project-store';
import type { RibbonTab } from '../project-store';
import { RIBBON_TABS, RibbonTabCommands, tabWords } from './Ribbon';
import { takeFocus } from './dialog-focus';

/** A ribbon command as the finder read it: its tab, group and name, and whether it is on. */
export interface RibbonCommand {
  tab: RibbonTab;
  group: string;
  name: string;
  enabled: boolean;
}

interface Match {
  key: string;
  /** What it is called. */
  name: string;
  /** Where it is: "Insert › Media", "Help", "Slide 3". */
  where: string;
  enabled: boolean;
  choose: () => void;
}

/** A button's name as a screen reader reads it: its label, else its words. */
export function buttonName(button: Element): string {
  return (button.getAttribute('aria-label') ?? button.textContent ?? '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Every command on the ribbon's tabs, read from them drawn hidden (B24). */
function readRibbon(root: HTMLElement): RibbonCommand[] {
  const found: RibbonCommand[] = [];
  for (const section of root.querySelectorAll<HTMLElement>('[data-finder-tab]')) {
    const tab = section.dataset['finderTab'] as RibbonTab;
    for (const button of section.querySelectorAll<HTMLButtonElement>('[role="group"] button')) {
      const name = buttonName(button);
      const group = button.closest('[role="group"]')?.getAttribute('aria-label') ?? '';
      if (!name || found.some((each) => each.tab === tab && each.name === name)) continue;
      found.push({ tab, group, name, enabled: !button.disabled });
    }
  }
  return found;
}

const nextFrame = () => new Promise<void>((done) => requestAnimationFrame(() => done()));

/**
 * Press a ribbon command as a click would: show its tab (as clicking the tab does, so a folded
 * ribbon opens over the slide), open its group if the window has folded it, then press it.
 */
export async function pressRibbonCommand(command: RibbonCommand): Promise<boolean> {
  const ribbon = document.querySelector<HTMLElement>('[data-testid="ribbon"]');
  if (!ribbon) return false;
  const label = tabWords(command.tab).label;
  const tab = [...ribbon.querySelectorAll<HTMLButtonElement>('[role="tab"]')].find(
    (each) => buttonName(each) === label,
  );
  const collapsed = ribbon.classList.contains('ribbon-collapsed');
  if (tab && (collapsed || getEditorState().ribbonTab !== command.tab)) tab.click();
  await nextFrame();
  await nextFrame();
  const inGroup = (scope: ParentNode) =>
    [...scope.querySelectorAll<HTMLButtonElement>('button')].find(
      (each) => buttonName(each) === command.name,
    );
  const group = [...ribbon.querySelectorAll<HTMLElement>('[role="group"]')].find(
    (each) => each.getAttribute('aria-label') === command.group,
  );
  let button = group ? inGroup(group) : undefined;
  if (!button && group?.classList.contains('ribbon-group-folded')) {
    group.querySelector<HTMLButtonElement>('button[aria-haspopup]')?.click();
    await nextFrame();
    const panel = document.querySelector('.ribbon-group-panel');
    button = panel ? inGroup(panel) : undefined;
  }
  if (!button || button.disabled) return false;
  button.focus();
  button.click();
  return true;
}

/**
 * Find a Command or Slide (docs/briefs/B24-finding-things.md): one box for every ribbon command,
 * every menu item and every slide, by name or the slide's words. Up and Down, Enter, Escape.
 */
export function CommandFinder({ onClose }: { onClose: () => void }) {
  const { open } = useEditor();
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const [menu, setMenu] = useState<MenuItemInfo[]>([]);
  const [ribbon, setRibbon] = useState<RibbonCommand[]>([]);
  const hidden = useRef<HTMLDivElement>(null);
  // The hidden tabs are drawn for one reading, then left out.
  const [reading, setReading] = useState(true);
  const returnTo = useRef<Element | null>(document.activeElement);
  const id = useId();

  useEffect(() => {
    void window.vedraopus.app.listMenuItems().then(setMenu);
  }, []);
  // The ribbon's tabs, drawn once hidden below, read as soon as they are drawn.
  useLayoutEffect(() => {
    if (hidden.current) setRibbon(readRibbon(hidden.current));
    setReading(false);
  }, []);

  const close = (refocus: boolean) => {
    onClose();
    if (refocus && returnTo.current instanceof HTMLElement) returnTo.current.focus();
  };

  const slideWords = useMemo(() => (open ? slideSearchText(open.project) : null), [open]);
  const words = query.trim().toLowerCase();
  const matches: Match[] = useMemo(() => {
    if (words === '') return [];
    const all: Match[] = [];
    if (open && slideWords) {
      const numbers = slideNumbers(open.project);
      for (const scene of open.project.scenes) {
        for (const slide of scene.slides) {
          const number = numbers.get(slide.id);
          if (!(slideWords.get(slide.id) ?? '').includes(words) && String(number) !== words) {
            continue;
          }
          all.push({
            key: `slide-${slide.id}`,
            name: slide.title || 'Untitled slide',
            where: t('finder.slide', { number: number ?? '' }),
            enabled: true,
            choose: () => editor.editSlide(slide.id),
          });
        }
      }
    }
    for (const command of ribbon) {
      if (!command.name.toLowerCase().includes(words)) continue;
      all.push({
        key: `ribbon-${command.tab}-${command.name}`,
        name: command.name,
        where: `${tabWords(command.tab).label} › ${command.group}`,
        enabled: command.enabled,
        choose: () => void pressRibbonCommand(command),
      });
    }
    for (const item of menu) {
      const name = item.path.at(-1)!;
      if (!name.toLowerCase().includes(words)) continue;
      all.push({
        key: `menu-${item.id}`,
        name,
        where: item.path.slice(0, -1).join(' › '),
        enabled: item.enabled,
        choose: () => void window.vedraopus.app.runMenuItem(item.id),
      });
    }
    // Names that start with the words first, then the rest, each in their order.
    return [
      ...all.filter((each) => each.name.toLowerCase().startsWith(words)),
      ...all.filter((each) => !each.name.toLowerCase().startsWith(words)),
    ].slice(0, 50);
  }, [words, open, slideWords, ribbon, menu]);

  const current = Math.min(active, Math.max(0, matches.length - 1));
  const choose = (match: Match | undefined) => {
    if (!match || !match.enabled) return;
    close(false);
    match.choose();
  };

  return (
    <div
      className="dialog-backdrop finder-backdrop"
      role="presentation"
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) close(true);
      }}
    >
      <div
        className="finder"
        role="dialog"
        aria-label={t('finder.title')}
        data-testid="command-finder"
      >
        <input
          ref={takeFocus}
          className="finder-input"
          role="combobox"
          aria-expanded={matches.length > 0}
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          aria-activedescendant={matches[current] ? `${id}-${current}` : undefined}
          aria-label={t('finder.title')}
          placeholder={t('finder.placeholder')}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setActive(0);
          }}
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              event.preventDefault();
              event.stopPropagation();
              close(true);
            } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
              event.preventDefault();
              const step = event.key === 'ArrowDown' ? 1 : -1;
              if (matches.length > 0) {
                setActive((current + step + matches.length) % matches.length);
              }
            } else if (event.key === 'Enter') {
              event.preventDefault();
              choose(matches[current]);
            }
          }}
        />
        <ul
          className="finder-list"
          role="listbox"
          id={`${id}-list`}
          aria-label={t('finder.results')}
        >
          {matches.map((match, index) => (
            <li
              key={match.key}
              id={`${id}-${index}`}
              role="option"
              aria-selected={index === current}
              aria-disabled={!match.enabled || undefined}
              className="finder-option"
              onPointerMove={() => setActive(index)}
              onClick={() => choose(match)}
            >
              <span className="finder-name">{match.name}</span>
              <span className="finder-where">
                {match.where}
                {!match.enabled && ` · ${t('finder.off')}`}
              </span>
            </li>
          ))}
        </ul>
        {words !== '' && matches.length === 0 && (
          <p className="finder-none" role="status">
            {t('finder.none')}
          </p>
        )}
        {/* Every ribbon tab, drawn once out of sight, for their commands' names. */}
        {open && reading && (
          <div ref={hidden} hidden aria-hidden="true" className="finder-ribbon">
            {RIBBON_TABS.map((tab) => (
              <div key={tab} data-finder-tab={tab}>
                <RibbonTabCommands tab={tab} />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
