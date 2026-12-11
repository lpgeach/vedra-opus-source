import { FilePanel } from './FilePanel';
import { ChoicesButton } from './ChoicesButton';
import { StylesGroup } from './StylesGroup';
import {
  BUILT_IN_VARIABLES,
  createId,
  feedbackMasterOf,
  placeholdersMissingFrom,
  shapePreset,
  shapePresetLabel,
  shapePresetNames,
  PHONE_SIZE,
} from '@vedraopus/model';
import type {
  Fill,
  FreeformKind,
  Question,
  RichText,
  SceneObject,
  ShapeGeometry,
  Theme,
} from '@vedraopus/model';
import { closedPath } from '@vedraopus/render';
import {
  useEffect,
  useLayoutEffect,
  useReducer,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { OFF_SLIDE, PANELS, THEMES } from '../../shared/settings';
import { t } from '../../shared/strings';
import type { OffSlide, PanelName, ThemeChoice } from '../../shared/settings';
import {
  cancelFormatPainter,
  canPickFormat,
  pickFormat,
  useFormatPainter,
} from '../format-painter';
import { currentSlide, editedSlide, editor, getEditorState, useEditor } from '../project-store';
import type { RibbonTab } from '../project-store';
import { forgetWholeText, wholeRange, wholeTextEditor } from '../stage/whole-text';
import type { Editor as TextEditorInstance } from '@tiptap/core';
import { stage } from '../stage/actions';
import { ui, useSettings } from '../ui-store';
import {
  focusTextNow,
  getActiveTextEditor,
  getTextEditorVersion,
  subscribeActiveTextEditor,
  whenTextEditorOpens,
} from '../stage/text-editor-state';
import { Icon } from './icons';
import type { IconName } from './icons';
import { AnimationsTab } from './AnimationsTab';
import { Command, FoldedGroups, Group, Stack, shownName } from './ribbon-parts';
import type { GroupFit } from './ribbon-parts';
import { addSlideLayer } from './LayersPanel';
import { overview } from '../overview-actions';
import { popupPlace, useDismiss } from './popover';
import { Tabs } from './Tabs';
import { TransitionsTab } from './TransitionsTab';
import { PlayerDialog } from './PlayerDialog';
import { TrackingDialog } from './TrackingDialog';
import { FindReplaceDialog } from './FindReplaceDialog';
import { isPreset, THEME_PRESETS } from '../theme-presets';
import {
  COMMON_FONTS,
  FONT_LICENCE_NOTE,
  INSTALLED_FONT_NOTE,
  loadInstalledFonts,
  useInstalledFonts,
} from '../fonts';
import { importedFonts, themeSlotLabel } from '@vedraopus/model';

/** The ribbon's tabs; their words are looked up as the ribbon draws, in the editor's language (P10.4). */
export const RIBBON_TABS = [
  'home',
  'insert',
  'slides',
  'design',
  'transitions',
  'animations',
  'view',
] as const satisfies readonly RibbonTab[];
export const tabWords = (id: RibbonTab) => ({ id, label: t(`ribbon.tab.${id}`) });

const PANEL_BUTTONS: Record<PanelName, { label: string; icon: IconName }> = {
  left: { label: 'Left Panel', icon: 'panelLeft' },
  bottom: { label: 'Bottom Panel', icon: 'panelBottom' },
  right: { label: 'Right Panel', icon: 'panelRight' },
};

const THEME_BUTTONS: Record<ThemeChoice, { label: string; icon: IconName }> = {
  system: { label: 'System', icon: 'system' },
  light: { label: 'Light', icon: 'light' },
  dark: { label: 'Dark', icon: 'dark' },
};

/** What the stage shows of objects past the slide's edges (B2). */
const OFF_SLIDE_BUTTONS: Record<OffSlide, { label: string; title: string; icon: IconName }> = {
  show: { label: 'Show', title: 'Show objects past the slide in full', icon: 'offSlideShow' },
  dim: { label: 'Dim', title: 'Show objects past the slide at half strength', icon: 'offSlideDim' },
  hide: {
    label: 'Hide',
    title: 'Hide objects past the slide, as the course does',
    icon: 'offSlideHide',
  },
};

/** The tabbed command area under the top bar. */
export function Ribbon() {
  const { ribbonTab: tab, view } = useEditor();
  const tabs = RIBBON_TABS.map(tabWords);
  const { ribbonCollapsed } = useSettings().layout;
  // Collapsed, a tab clicked shows its commands over the stage until one is used (B17).
  const [peek, setPeek] = useState(false);
  const ribbon = useRef<HTMLDivElement>(null);
  useDismiss(ribbon, peek, () => setPeek(false));
  const showCommands = !ribbonCollapsed || peek;
  const [attachRow, groupFit] = useFolding(tab);
  return (
    <div
      className={`ribbon${ribbonCollapsed ? ' ribbon-collapsed' : ''}`}
      data-testid="ribbon"
      ref={ribbon}
    >
      <div className="ribbon-tab-row" data-testid="ribbon-tab-row">
        <div className="ribbon-tabs-start">
          {/* File, before the tabs (B20): a panel of the project's commands, not a tab. */}
          <FilePanel />
          <Tabs
            label="Ribbon"
            className="ribbon-tabs"
            tabs={tabs}
            active={tab}
            onSelect={(id) => {
              editor.setRibbonTab(id);
              if (ribbonCollapsed) setPeek(id !== tab || !peek);
            }}
          />
        </div>
        {/* The views, centred under the course's title (Luke, 2026-11-28), out of the crowded
            title bar. */}
        <div className="segmented ribbon-views" role="group" aria-label={t('topBar.views')}>
          <button aria-pressed={view === 'overview'} onClick={() => editor.setView('overview')}>
            <Icon name="overview" />
            <span>{t('topBar.overview')}</span>
          </button>
          <button aria-pressed={view === 'slide'} onClick={() => editor.setView('slide')}>
            <Icon name="slide" />
            <span>{t('topBar.slideView')}</span>
          </button>
          <button aria-pressed={view === 'master'} onClick={() => editor.openMaster()}>
            <Icon name="master" />
            <span>{t('topBar.masterView')}</span>
          </button>
        </div>
        {/* Preview and Publish are in the title bar's top right (Luke, 2026-11-28). */}
        <div className="ribbon-tab-actions">
          <button
            className="icon-button"
            aria-label={ribbonCollapsed ? t('ribbon.expand') : t('ribbon.collapse')}
            title={ribbonCollapsed ? t('ribbon.expand') : t('ribbon.collapse')}
            aria-pressed={ribbonCollapsed}
            data-testid="ribbon-collapse"
            onClick={() => {
              setPeek(false);
              ui.setRibbonCollapsed(!ribbonCollapsed);
            }}
          >
            <Icon name={ribbonCollapsed ? 'chevronDown' : 'chevronUp'} />
          </button>
        </div>
      </div>
      {showCommands && (
        <div
          ref={attachRow}
          className={`ribbon-commands${ribbonCollapsed ? ' ribbon-commands-over' : ''}`}
          role="tabpanel"
          aria-label={tab}
          onClick={(event) => {
            // Over the stage, the commands go once one is used; a menu's button keeps them.
            const button = (event.target as Element).closest('button, [role="menuitem"]');
            if (peek && button && !button.hasAttribute('aria-haspopup')) setPeek(false);
          }}
          // In a narrow window the wheel scrolls the commands sideways (Phase 9 review).
          onWheel={(event) => {
            if (event.deltaX === 0 && event.deltaY !== 0)
              event.currentTarget.scrollLeft += event.deltaY;
          }}
        >
          <RibbonTabCommands tab={tab} fit={groupFit} />
        </div>
      )}
    </div>
  );
}

/**
 * One tab's commands. The ribbon draws the chosen tab's, fitted to the window; the command finder
 * (B24) draws every tab's, hidden and all open, to read their names.
 */
export function RibbonTabCommands({ tab, fit = ALL_OPEN }: { tab: RibbonTab; fit?: GroupFit }) {
  return (
    <FoldedGroups.Provider value={fit}>
      {tab === 'home' && <HomeTab />}
      {tab === 'insert' && <InsertTab />}
      {tab === 'slides' && <SlidesTab />}
      {tab === 'design' && <DesignTab />}
      {tab === 'transitions' && <TransitionsTab />}
      {tab === 'animations' && <AnimationsTab />}
      {tab === 'view' && <ViewTab />}
    </FoldedGroups.Provider>
  );
}

/**
 * Keeps the ribbon inside the window (B17), in two steps, as office ribbons do. When a tab's
 * groups are wider than the ribbon, they first tighten, from the right: their small commands
 * show only their icons (each keeps its name, as a tooltip and for screen readers). Only if the
 * tab still does not fit do groups fold into drop-downs, again from the right. As room comes
 * back, they unfold and loosen again from the left. Measured after every render and whenever
 * the ribbon changes size or content.
 */
function useFolding(tab: RibbonTab) {
  const [row, setRow] = useState<HTMLDivElement | null>(null);
  const [state, setState] = useState<{ tab: RibbonTab; fit: GroupFit }>({ tab, fit: ALL_OPEN });
  // Another tab starts open, and is measured afresh.
  const fit = state.tab === tab ? state.fit : ALL_OPEN;
  const [measure, remeasure] = useReducer((n: number) => n + 1, 0);
  // Each group's width in each form it has had, to know when there is room to undo a step.
  const widths = useRef(new Map<string, number>());
  useEffect(() => {
    if (!row) return;
    // The ribbon resized, or what is in it changed (a tab, a selection with text).
    const resized = new ResizeObserver(() => remeasure());
    const changed = new MutationObserver(() => remeasure());
    resized.observe(row);
    // Text too: a group's name changes (Font (whole box) → Font (selected text)).
    changed.observe(row, { childList: true, subtree: true, characterData: true });
    return () => {
      resized.disconnect();
      changed.disconnect();
    };
  }, [row]);
  useLayoutEffect(() => {
    if (!row) return;
    const groups = [...row.querySelectorAll<HTMLElement>(':scope > .ribbon-group')];
    const labelOf = (group: HTMLElement) => group.getAttribute('aria-label') ?? '';
    const formOf = (label: string) =>
      fit.folded.has(label) ? 'folded' : fit.tight.has(label) ? 'tight' : 'open';
    const key = (label: string, form: string) => `${tab}
${label}
${form}`;
    for (const group of groups) {
      const label = labelOf(group);
      widths.current.set(key(label, formOf(label)), group.offsetWidth);
    }
    // What the groups take, padding included: not `scrollWidth`, which is never less than the
    // row's own width, so it cannot tell how much room is spare.
    const style = getComputedStyle(row);
    const room = row.clientWidth;
    const used =
      groups.reduce((sum, group) => sum + group.offsetWidth, 0) +
      parseFloat(style.paddingLeft) +
      parseFloat(style.paddingRight);
    const labels = groups.map(labelOf);
    let next: GroupFit | null = null;
    // Folding helps only a group wider tight than folded: a group of two icons is narrower than
    // the button that would hold them (alpha 9: Editing and Styles folded made Home wider).
    const foldingSaves = (label: string) => {
      const folded = widths.current.get(key(label, 'folded'));
      const tight = widths.current.get(key(label, 'tight'));
      return folded === undefined || tight === undefined || folded < tight;
    };
    if (used > room + 1) {
      // Too wide: tighten the last open group; when all are tight, fold the last unfolded one
      // that folding makes narrower, after opening any that folding made wider.
      const open = [...labels].reverse().find((label) => formOf(label) === 'open');
      const wider = labels.find((label) => formOf(label) === 'folded' && !foldingSaves(label));
      const unfolded = [...labels]
        .reverse()
        .find((label) => formOf(label) !== 'folded' && foldingSaves(label));
      if (open !== undefined) next = { ...fit, tight: new Set([...fit.tight, open]) };
      else if (wider !== undefined)
        next = { ...fit, folded: new Set([...fit.folded].filter((each) => each !== wider)) };
      else if (unfolded !== undefined)
        next = { ...fit, folded: new Set([...fit.folded, unfolded]) };
    } else {
      // Room to spare: unfold the first folded group, else loosen the first tight one, if it
      // fits at the width it had in that form.
      const folded = labels.find((label) => formOf(label) === 'folded');
      const tight = labels.find((label) => formOf(label) === 'tight');
      const undo = folded ?? tight;
      if (undo !== undefined) {
        const now = groups[labels.indexOf(undo)]!.offsetWidth;
        const then = widths.current.get(key(undo, folded !== undefined ? 'tight' : 'open'));
        if (then !== undefined && used - now + then <= room) {
          next =
            folded !== undefined
              ? { ...fit, folded: new Set([...fit.folded].filter((each) => each !== undo)) }
              : { ...fit, tight: new Set([...fit.tight].filter((each) => each !== undo)) };
        }
      }
    }
    if (next) {
      const fitNext = next;
      setState(() => ({ tab, fit: fitNext }));
    }
  }, [row, tab, fit, measure]);
  return [setRow, fit] as const;
}

const ALL_OPEN: GroupFit = { tight: new Set(), folded: new Set() };

/** Preview: the whole course, or this slide or scene from its menu (B17). */
export function PreviewButton() {
  const [place, setPlace] = useState<CSSProperties | null>(null);
  const container = useRef<HTMLDivElement>(null);
  const isOpen = place !== null;
  useDismiss(container, isOpen, () => setPlace(null));
  const choose = (scope: 'slide' | 'scene' | 'project') => {
    setPlace(null);
    void editor.preview(scope);
  };
  return (
    <div className="gallery ribbon-preview" ref={container}>
      <button className="ribbon-preview-main" onClick={() => void editor.preview('project')}>
        <Icon name="play" size={16} />
        <span>{t('ribbon.preview')}</span>
      </button>
      <button
        className="ribbon-preview-more"
        aria-label={t('ribbon.previewChoices')}
        title={t('ribbon.previewChoices')}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        onClick={() => setPlace(isOpen ? null : popupPlace(container))}
      >
        <Icon name="chevronDown" size={12} />
      </button>
      {place && (
        <div className="menu-panel" role="menu" aria-label={t('ribbon.preview')} style={place}>
          <button role="menuitem" className="menu-item" onClick={() => choose('slide')}>
            {t('ribbon.thisSlide')}
          </button>
          <button role="menuitem" className="menu-item" onClick={() => choose('scene')}>
            {t('ribbon.thisScene')}
          </button>
          <button role="menuitem" className="menu-item" onClick={() => choose('project')}>
            {t('ribbon.entireProject')}
          </button>
        </div>
      )}
    </div>
  );
}

function useActiveTextEditor() {
  // Re-render on every change inside the editor, not only when it opens or closes.
  useSyncExternalStore(subscribeActiveTextEditor, getTextEditorVersion, () => 0);
  return useSyncExternalStore(subscribeActiveTextEditor, getActiveTextEditor, () => null);
}

/** The kinds that have words: every shape can hold text, an empty one gets it when typed into. */
type TextCarryingObject = Extract<SceneObject, { type: 'text' | 'button' | 'shape' }>;

/** Whether a kind carries text (every shape can hold text: an empty one gets it when typed into). */
function hasTextKind(object: SceneObject): object is TextCarryingObject {
  return object.type === 'text' || object.type === 'button' || object.type === 'shape';
}

/**
 * The selected (or edited) objects that carry text. More than one when several boxes are
 * selected, so formatting applies to all of them (alpha 10 feedback).
 */
function selectedTextObjects(): TextCarryingObject[] {
  const { open, view, selectedSlideId, masterTargetId, editingTextId, selection } =
    getEditorState();
  if (!open) return [];
  const ids = editingTextId ? [editingTextId] : selection;
  if (ids.length === 0) return [];
  const current = editedSlide(open.history.project, view, selectedSlideId, masterTargetId);
  if (!current) return [];
  const byId = new Map(current.slide.baseLayer.objects.map((object) => [object.id, object]));
  const found: TextCarryingObject[] = [];
  for (const id of ids) {
    const object = byId.get(id);
    if (object && hasTextKind(object)) found.push(object);
  }
  return found;
}

type Chain = ReturnType<TextEditorInstance['chain']>;

/** True when a document holds at least one character. */
function hasAnyText(doc: RichText): boolean {
  const visit = (node: { text?: string; content?: unknown[] }): boolean =>
    (typeof node.text === 'string' && node.text.length > 0) ||
    (node.content ?? []).some((child) => visit(child as { text?: string; content?: unknown[] }));
  return visit(doc as { content?: unknown[] });
}

/** The project's variables, then the built-in ones, by name. */
function variableNames(): string[] {
  const open = getEditorState().open;
  return [
    ...(open?.project.variables.map((variable) => variable.name) ?? []),
    ...BUILT_IN_VARIABLES.map((variable) => variable.name),
  ];
}

/** What a shape that has never had text starts from. */
const EMPTY_TEXT: RichText = { type: 'doc', content: [{ type: 'paragraph' }] };

/**
 * What the text tools act on: the text being edited on the stage (its current
 * selection), or, when a box is only selected, all of its text.
 */
function useTextTarget() {
  const active = useActiveTextEditor();
  void useEditor();
  const targets = selectedTextObjects();
  // While editing, the text tools act on the editor's selection, not on several boxes.
  const objects = active ? [] : targets;
  const obj = targets[0] ?? null;
  const doc = obj ? ((obj.props.text as RichText | null) ?? EMPTY_TEXT) : null;
  const ed = active ?? (doc ? wholeTextEditor(doc) : null);
  /**
   * `refocus` puts the caret back in the text afterwards. Fields the author
   * types into pass false, or each keystroke would take focus away from them.
   */
  const apply = (run: (chain: Chain) => Chain, refocus = true) => {
    if (active) {
      run(refocus ? active.chain().focus() : active.chain()).run();
      if (refocus) focusTextNow(active);
      return;
    }
    const open = getEditorState().open;
    if (!obj || !doc || !open) return;
    const withText = objects.filter((object) => hasAnyText(object.props.text ?? EMPTY_TEXT));
    if (withText.length === 0) {
      // Nothing to format yet: start typing in it, with the formatting ready for
      // what is typed (as office apps do). A shape gets an empty paragraph first.
      if (obj.type === 'shape' && !obj.props.text) {
        open.history.execute('object.update', {
          objectId: obj.id,
          changes: { props: { text: EMPTY_TEXT } },
        });
      }
      whenTextEditorOpens((ed) => run(ed.chain().focus()).run());
      editor.startEditingText(obj.id);
      return;
    }
    const many = withText.length > 1;
    if (many) editor.beginGesture('Format text');
    try {
      for (const object of withText) {
        const whole = wholeTextEditor((object.props.text as RichText | null) ?? EMPTY_TEXT);
        run(whole.chain().setTextSelection(wholeRange(whole))).run();
        open.history.execute('object.update', {
          objectId: object.id,
          changes: { props: { text: whole.getJSON() } },
        });
      }
    } finally {
      if (many) editor.commitGesture();
    }
    forgetWholeText();
  };
  const refocus = () => {
    if (!active) return;
    active.commands.focus();
    focusTextNow(active);
  };
  return { ed, obj, targets, editing: !!active, apply, refocus };
}

/**
 * A ribbon field the author types into. It shows what they are typing while it
 * has focus and the text's own value otherwise; Enter or Escape returns to the text.
 */
function RibbonField({
  label,
  value,
  onCommit,
  onDone,
  type = 'number',
  min,
  max,
  placeholder,
  list,
}: {
  label: string;
  value: string;
  /** Called with each usable value as it is typed; null means "cleared". */
  onCommit: (value: string | null) => void;
  onDone: () => void;
  type?: 'number' | 'text';
  min?: number;
  max?: number;
  placeholder?: string;
  list?: string;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  // Applying a change can make the text editor take focus back. While that is
  // put right, the blur and focus it causes must not reset what is being typed.
  const committing = useRef(false);
  // Each keystroke applies, so the author sees the result as they type. For a
  // whole box those are document changes; they are gathered into one undo step
  // that ends when the field is left. (While editing text, the text editor
  // keeps its own history until the edit is committed.)
  const gathering = useRef(false);
  const finish = () => {
    if (gathering.current) editor.commitGesture();
    gathering.current = false;
  };
  // If the field goes away mid-entry (its tab closes), the step still has to end.
  useEffect(
    () => () => {
      if (gathering.current) editor.commitGesture();
      gathering.current = false;
    },
    [],
  );
  const commit = (input: HTMLInputElement, next: string | null) => {
    committing.current = true;
    if (!gathering.current && getActiveTextEditor() === null) {
      editor.beginGesture('Format text');
      gathering.current = true;
    }
    onCommit(next);
    if (document.activeElement !== input) input.focus();
    committing.current = false;
  };
  const usable = (text: string) => {
    if (type === 'text') return true;
    const n = Number(text);
    return Number.isFinite(n) && (min === undefined || n >= min) && (max === undefined || n <= max);
  };
  return (
    <input
      className={`ribbon-input ${type === 'number' ? 'ribbon-number' : ''}`}
      // A real number input does not take the typing caret while text is
      // selected in the editor (Chromium), so keystrokes went nowhere. A text
      // input does; it is limited to digits and a decimal point below.
      type="text"
      inputMode={type === 'number' ? 'decimal' : undefined}
      list={list}
      aria-label={label}
      placeholder={placeholder}
      value={draft ?? value}
      onFocus={() => {
        if (!committing.current) setDraft(value);
      }}
      onBlur={() => {
        if (committing.current) return;
        setDraft(null);
        finish();
      }}
      onChange={(event) => {
        const raw = event.target.value;
        const text = type === 'number' ? raw.replace(/[^0-9.]/g, '') : raw;
        setDraft(text);
        if (type === 'text') return;
        if (text === '') commit(event.currentTarget, null);
        else if (usable(text)) commit(event.currentTarget, text);
      }}
      onKeyDown={(event) => {
        event.stopPropagation();
        if (event.key === 'Enter') {
          if (type === 'text')
            onCommit(draft === null || draft.trim() === '' ? null : draft.trim());
          setDraft(null);
          finish();
          onDone();
        } else if (event.key === 'Escape') {
          setDraft(null);
          finish();
          onDone();
        }
      }}
    />
  );
}

const FONT_SIZES = [10, 12, 14, 16, 18, 20, 24, 28, 32, 36, 48, 60, 72, 96];
const DEFAULT_FONT_SIZE = 18;
const LINE_HEIGHTS = ['1', '1.15', '1.3', '1.5', '2'];
/** What "add space before/after paragraph" adds, in stage units. */
const PARAGRAPH_SPACE = 12;

/** A small ribbon button that is just a picture; its name is the tooltip and the accessible name. */
function IconButton({
  label,
  icon,
  pressed,
  onClick,
  children,
}: {
  label: string;
  icon?: IconName;
  pressed?: boolean;
  onClick: () => void;
  /** Used instead of `icon` for letter-shaped buttons such as B, I and U. */
  children?: ReactNode;
}) {
  return (
    <button
      className="ribbon-button small icon-only"
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      onClick={onClick}
    >
      {icon ? <Icon name={icon} /> : children}
    </button>
  );
}

/** An icon button that opens a small panel beneath it (a menu, or a field). */
function IconPopover({
  label,
  icon,
  pressed,
  large,
  compact,
  disabled,
  hint,
  children,
}: {
  label: string;
  icon: IconName;
  pressed?: boolean;
  /** A full-size ribbon command with its words under the icon, not a small icon (B17). */
  large?: boolean;
  /** A row with a small icon and its words, to stack (B17). */
  compact?: boolean;
  disabled?: boolean;
  /** Why it is disabled, shown on hover. */
  hint?: string;
  children: (close: () => void) => ReactNode;
}) {
  const [place, setPlace] = useState<CSSProperties | null>(null);
  const open = place !== null;
  const container = useRef<HTMLDivElement>(null);
  useDismiss(
    container,
    open,
    () => setPlace(null),
    () => setPlace(popupPlace(container)),
  );
  return (
    <div className="gallery" ref={container}>
      <button
        className={
          compact
            ? 'ribbon-button compact'
            : large
              ? 'ribbon-button'
              : 'ribbon-button small icon-only'
        }
        aria-label={label}
        title={disabled && hint ? hint : label}
        aria-haspopup="true"
        aria-expanded={open}
        aria-pressed={pressed}
        disabled={disabled}
        onClick={() => setPlace(open ? null : popupPlace(container))}
      >
        <Icon name={icon} size={large ? 20 : 16} />
        {(large || compact) && <span>{shownName(label)}</span>}
      </button>
      {place && (
        <div className="menu-panel" role="menu" aria-label={label} style={place}>
          {children(() => setPlace(null))}
        </div>
      )}
    </div>
  );
}

/** The characters Insert → Symbol offers (B17): punctuation, arrows, maths, currency and marks. */
const SYMBOLS = [
  '©',
  '®',
  '™',
  '°',
  '§',
  '¶',
  '†',
  '‡',
  '•',
  '…',
  '–',
  '—',
  '‘',
  '’',
  '“',
  '”',
  '«',
  '»',
  '‹',
  '›',
  '¿',
  '¡',
  '×',
  '÷',
  '±',
  '≠',
  '≈',
  '≤',
  '≥',
  '∞',
  '√',
  '∑',
  'π',
  'µ',
  'Ω',
  '∆',
  '½',
  '¼',
  '¾',
  '²',
  '³',
  '€',
  '£',
  '¥',
  '¢',
  '←',
  '→',
  '↑',
  '↓',
  '↔',
  '⇒',
  '✓',
  '✗',
  '★',
  '☆',
  '♥',
  '♦',
  '♣',
  '♠',
  '☐',
];

/**
 * Insert → Symbol (B17): a character from the grid, typed where the text cursor is, or at the
 * end of a selected object's text (which opens for editing).
 */
/** Small (`small`), to stack; large when it stands alone. */
function SymbolCommand({ small = false }: { small?: boolean }) {
  const { obj, editing, apply } = useTextTarget();
  const type = (symbol: string) => {
    if (editing) {
      apply((chain) => chain.insertContent(symbol));
      return;
    }
    if (!obj) return;
    whenTextEditorOpens((ed) => ed.chain().focus('end').insertContent(symbol).run());
    editor.startEditingText(obj.id);
  };
  return (
    <IconPopover
      label={t('ribbon.symbol')}
      icon="symbol"
      compact={small}
      large={!small}
      disabled={!obj}
      hint="Select an object with text, or edit its text"
    >
      {(close) => (
        <div className="symbol-grid" role="group" aria-label="Symbols">
          {SYMBOLS.map((symbol) => (
            <button
              key={symbol}
              className="symbol-cell"
              aria-label={`Insert ${symbol}`}
              onClick={() => {
                close();
                type(symbol);
              }}
            >
              {symbol}
            </button>
          ))}
        </div>
      )}
    </IconPopover>
  );
}

/**
 * Insert → Hyperlink (B17): while text is being edited, a link on the selected text; on a
 * selected object, a trigger that opens the address when it is clicked.
 */
/** Small (`small`), to stack; large when it stands alone. */
function HyperlinkCommand({ small = false }: { small?: boolean }) {
  const { ed, editing, apply, refocus } = useTextTarget();
  const { open, view, selectedSlideId, masterTargetId, selection } = useEditor();
  const current = open ? editedSlide(open.project, view, selectedSlideId, masterTargetId) : null;
  const target =
    !editing && current && !current.isMaster && selection.length === 1
      ? current.slide.baseLayer.objects.find((each) => each.id === selection[0])
      : undefined;
  const onText = editing;
  const href = onText && ed ? ((ed.getAttributes('link')['href'] as string) ?? '') : '';
  const addClickTrigger = (url: string) => {
    if (!open || !current || !target) return;
    open.history.execute('trigger.add', {
      slideId: current.slide.id,
      trigger: {
        id: createId('trigger'),
        owner: { kind: 'object', id: target.id },
        event: { type: 'click', object: target.id },
        action: { type: 'openUrl', url },
        conditions: null,
        otherwise: null,
        enabled: true,
      },
    });
  };
  return (
    <IconPopover
      label={t('ribbon.hyperlink')}
      icon="link"
      compact={small}
      large={!small}
      disabled={!onText && !target}
      hint="Select text or an object to link"
    >
      {(close) => (
        <div className="link-popover">
          <RibbonField
            label="Link address"
            type="text"
            value={href}
            placeholder="https://… then Enter"
            onCommit={(value) => {
              if (onText) {
                apply(
                  (c) =>
                    value === null
                      ? c.extendMarkRange('link').unsetLink()
                      : c.extendMarkRange('link').setLink({ href: value }),
                  false,
                );
              } else if (value !== null) {
                addClickTrigger(value);
              }
            }}
            onDone={() => {
              close();
              refocus();
            }}
          />
          {!onText && (
            <p className="muted link-hint">
              Opens the address when the object is clicked, as a trigger you can change in the
              Triggers panel.
            </p>
          )}
        </div>
      )}
    </IconPopover>
  );
}

/**
 * The Font list's choices (B46): the theme's two, fonts common to Windows and macOS, and the
 * fonts installed here, each group named; a font in use that none of these has is kept first.
 */
function FontOptions({ current }: { current: string }) {
  const installed = useInstalledFonts();
  const { open } = useEditor();
  const imported = open ? importedFonts(open.project).map((font) => font.family) : [];
  const common = new Set<string>(COMMON_FONTS);
  const listed = new Set<string>([
    '',
    'body',
    'heading',
    ...imported,
    ...COMMON_FONTS,
    ...installed,
  ]);
  return (
    <>
      <option value="">Default font</option>
      {current && !listed.has(current) && <option value={current}>{current}</option>}
      <optgroup label="Theme">
        <option value="body">Theme Body</option>
        <option value="heading">Theme Heading</option>
      </optgroup>
      {imported.length > 0 && (
        <optgroup label="Imported with this course">
          {imported.map((font) => (
            <option key={font} value={font}>
              {font}
            </option>
          ))}
        </optgroup>
      )}
      <optgroup label="On Windows and Mac">
        {COMMON_FONTS.map((font) => (
          <option key={font} value={font}>
            {font}
          </option>
        ))}
      </optgroup>
      {installed.length > 0 && (
        <optgroup label="On this computer only" title={INSTALLED_FONT_NOTE}>
          {installed
            .filter((font) => !common.has(font))
            .map((font) => (
              <option key={font} value={font}>
                {font}
              </option>
            ))}
        </optgroup>
      )}
    </>
  );
}

/**
 * The Font, Paragraph and Fit groups, on Home (B17): for the text being edited, or the whole of
 * a selected object's text; dimmed when nothing with text is selected.
 */
function TextGroups() {
  const { ed, obj, targets, editing, apply, refocus } = useTextTarget();
  if (!ed || !obj) return <DimmedTextGroups />;
  const textStyle = ed.getAttributes('textStyle');
  const para = ed.getAttributes('paragraph');
  const fontFamily = (textStyle['fontFamily'] as string) || '';
  const fontSize = String(textStyle['fontSize'] ?? '').replace(/px$/, '');
  const rawColor = (textStyle['color'] as string) || '';
  const color = /^#[0-9a-f]{6}$/i.test(rawColor) ? rawColor : '#000000';
  const align = (para['textAlign'] as string) || 'left';
  // The list's bullets or numbers in their own colour (B54): the text's colour until one is set.
  const inList = ed.isActive('bulletList') || ed.isActive('orderedList');
  const rawMarker = String(
    ed.getAttributes('bulletList')['markerColor'] ??
      ed.getAttributes('orderedList')['markerColor'] ??
      '',
  );
  const markerColor = /^#[0-9a-f]{6}$/i.test(rawMarker) ? rawMarker : color;
  const lineHeight = String(para['lineHeight'] ?? '');
  const spaceBefore = Number(para['spaceBefore'] ?? 0);
  const spaceAfter = Number(para['spaceAfter'] ?? 0);
  const href = (ed.getAttributes('link')['href'] as string) || '';

  const setVerticalAlign = (value: 'top' | 'middle' | 'bottom') => {
    const open = getEditorState().open;
    if (!open) return;
    const many = targets.length > 1;
    if (many) editor.beginGesture('Align text vertically');
    try {
      for (const object of targets) {
        open.history.execute('object.update', {
          objectId: object.id,
          changes: { props: { verticalAlign: value } },
        });
      }
    } finally {
      if (many) editor.commitGesture();
    }
  };

  const setSize = (size: number | null, focus: boolean) =>
    apply(
      (chain) =>
        size === null
          ? chain.setMark('textStyle', { fontSize: null }).removeEmptyTextStyle()
          : chain.setMark('textStyle', { fontSize: `${size}px` }),
      focus,
    );
  const stepSize = (by: number) =>
    setSize(Math.min(400, Math.max(6, (Number(fontSize) || DEFAULT_FONT_SIZE) + by)), true);
  const paragraph = (attrs: Record<string, unknown>) =>
    apply((chain) => chain.updateAttributes('paragraph', attrs));
  const menuItem = (label: string, checked: boolean, run: () => void, close: () => void) => (
    <button
      key={label}
      role="menuitemcheckbox"
      aria-checked={checked}
      className="menu-item"
      onClick={() => {
        close();
        run();
      }}
    >
      <span className="menu-check">{checked ? '✓' : ''}</span>
      {label}
    </button>
  );

  return (
    <>
      <Group label={editing ? 'Font (selected text)' : 'Font (whole box)'}>
        <div className="format-rows">
          <div className="format-row">
            <select
              className="ribbon-select"
              aria-label="Font"
              title="Font"
              value={fontFamily}
              // The installed fonts are read when the list is first opened (B46).
              onPointerDown={() => void loadInstalledFonts()}
              onFocus={() => void loadInstalledFonts()}
              onChange={(e) => {
                const v = e.target.value;
                apply((chain) => (v ? chain.setFontFamily(v) : chain.unsetFontFamily()));
              }}
            >
              <FontOptions current={fontFamily} />
            </select>
            <RibbonField
              label="Font size"
              value={fontSize}
              placeholder={String(DEFAULT_FONT_SIZE)}
              min={6}
              max={400}
              onCommit={(v) => setSize(v === null ? null : Number(v), false)}
              onDone={refocus}
            />
            <ChoicesButton
              label="All sizes"
              testId="font-size-choices"
              choices={FONT_SIZES.map(String)}
              onChoose={(size) => setSize(Number(size), true)}
            />
            <IconButton label="Larger text" icon="textGrow" onClick={() => stepSize(2)} />
            <IconButton label="Smaller text" icon="textShrink" onClick={() => stepSize(-2)} />
          </div>
          <div className="format-row">
            <IconButton
              label="Bold"
              pressed={ed.isActive('bold')}
              onClick={() => apply((c) => c.toggleBold())}
            >
              <b>B</b>
            </IconButton>
            <IconButton
              label="Italic"
              pressed={ed.isActive('italic')}
              onClick={() => apply((c) => c.toggleItalic())}
            >
              <i className="serif">I</i>
            </IconButton>
            <IconButton
              label="Underline"
              pressed={ed.isActive('underline')}
              onClick={() => apply((c) => c.toggleUnderline())}
            >
              <u>U</u>
            </IconButton>
            {/* Back to the theme's style: font, size, colour, bold, italic and underline go, and
                the bullets' own colour (B54); links stay (B17). */}
            <IconButton
              label="Clear formatting"
              icon="clearFormat"
              onClick={() =>
                apply((c) =>
                  c
                    .unsetMark('bold')
                    .unsetMark('italic')
                    .unsetMark('strike')
                    .unsetMark('underline')
                    .unsetMark('textStyle')
                    .updateAttributes('bulletList', { markerColor: null })
                    .updateAttributes('orderedList', { markerColor: null }),
                )
              }
            />
            <label className="ribbon-button small icon-only color-button" title="Text colour">
              <span aria-hidden="true">A</span>
              <span className="color-bar" style={{ background: color }} aria-hidden="true" />
              <input
                type="color"
                aria-label="Text colour"
                value={color}
                onChange={(e) => apply((chain) => chain.setColor(e.target.value), false)}
              />
            </label>
          </div>
        </div>
      </Group>
      <Group label="Paragraph">
        <div className="format-rows">
          {/* One row for both kinds of alignment, so the group keeps to two rows (B49). */}
          <div className="format-row">
            <div className="format-set" role="radiogroup" aria-label="Alignment">
              {(
                [
                  ['left', 'Align left', 'alignLeft'],
                  ['center', 'Align centre', 'alignCenter'],
                  ['right', 'Align right', 'alignRight'],
                  ['justify', 'Justify', 'alignJustify'],
                ] as const
              ).map(([value, label, icon]) => (
                <IconButton
                  key={value}
                  label={label}
                  icon={icon}
                  pressed={align === value}
                  onClick={() => apply((chain) => chain.setTextAlign(value))}
                />
              ))}
            </div>
            <div className="format-set" role="radiogroup" aria-label="Vertical alignment">
              {(
                [
                  ['top', 'Align top', 'alignTop'],
                  ['middle', 'Align middle', 'alignMiddle'],
                  ['bottom', 'Align bottom', 'alignBottom'],
                ] as const
              ).map(([value, label, icon]) => (
                <IconButton
                  key={value}
                  label={label}
                  icon={icon}
                  pressed={obj.props.verticalAlign === value}
                  onClick={() => setVerticalAlign(value)}
                />
              ))}
            </div>
          </div>
          <div className="format-row">
            <IconButton
              label="Bulleted list"
              icon="listBullet"
              pressed={ed.isActive('bulletList')}
              onClick={() => apply((c) => c.toggleBulletList())}
            />
            <IconButton
              label="Numbered list"
              icon="listNumber"
              pressed={ed.isActive('orderedList')}
              onClick={() => apply((c) => c.toggleOrderedList())}
            />
            <label
              className="ribbon-button small icon-only color-button"
              aria-disabled={!inList}
              title={
                inList
                  ? 'Bullet and number colour'
                  : 'Put the text in a list to colour its bullets or numbers'
              }
            >
              <span aria-hidden="true">•</span>
              <span className="color-bar" style={{ background: markerColor }} aria-hidden="true" />
              <input
                type="color"
                aria-label="Bullet colour"
                disabled={!inList}
                value={markerColor}
                onChange={(e) =>
                  apply(
                    (chain) =>
                      chain
                        .updateAttributes('bulletList', { markerColor: e.target.value })
                        .updateAttributes('orderedList', { markerColor: e.target.value }),
                    false,
                  )
                }
              />
            </label>
            <IconPopover label="Line and paragraph spacing" icon="lineSpacing">
              {(close) => (
                <>
                  {LINE_HEIGHTS.map((value) =>
                    menuItem(
                      `Line spacing ${value}`,
                      (lineHeight || '1.3') === value,
                      () => paragraph({ lineHeight: value === '1.3' ? null : value }),
                      close,
                    ),
                  )}
                  <div className="menu-separator" />
                  {menuItem(
                    'Space before paragraph',
                    spaceBefore > 0,
                    () => paragraph({ spaceBefore: spaceBefore > 0 ? null : PARAGRAPH_SPACE }),
                    close,
                  )}
                  {menuItem(
                    'Space after paragraph',
                    spaceAfter > 0,
                    () => paragraph({ spaceAfter: spaceAfter > 0 ? null : PARAGRAPH_SPACE }),
                    close,
                  )}
                </>
              )}
            </IconPopover>
            <IconPopover label="Link" icon="link" pressed={href !== ''}>
              {(close) => (
                <div className="link-popover">
                  <RibbonField
                    label="Link address"
                    type="text"
                    value={href}
                    placeholder="https://… then Enter"
                    onCommit={(v) =>
                      apply(
                        (c) =>
                          v === null
                            ? c.extendMarkRange('link').unsetLink()
                            : c.extendMarkRange('link').setLink({ href: v }),
                        false,
                      )
                    }
                    onDone={() => {
                      close();
                      refocus();
                    }}
                  />
                  <button
                    className="menu-item"
                    disabled={href === ''}
                    onClick={() => {
                      close();
                      apply((c) => c.extendMarkRange('link').unsetLink());
                    }}
                  >
                    Remove link
                  </button>
                </div>
              )}
            </IconPopover>
            <IconPopover label="Insert variable" icon="variable">
              {(close) => (
                <>
                  {variableNames().map((name) =>
                    menuItem(
                      `%${name}%`,
                      false,
                      () => {
                        const text = `%${name}%`;
                        if (editing) {
                          apply((chain) => chain.insertContent(text));
                          return;
                        }
                        // Not editing: start editing, with the reference at the end of the text.
                        whenTextEditorOpens((ed) =>
                          ed.chain().focus('end').insertContent(text).run(),
                        );
                        if (obj.type === 'shape' && !obj.props.text) {
                          getEditorState().open?.history.execute('object.update', {
                            objectId: obj.id,
                            changes: { props: { text: EMPTY_TEXT } },
                          });
                        }
                        editor.startEditingText(obj.id);
                      },
                      close,
                    ),
                  )}
                  <div className="menu-separator" />
                  <button
                    className="menu-item"
                    onClick={() => {
                      close();
                      editor.setVariablesOpen(true);
                    }}
                  >
                    Manage variables…
                  </button>
                </>
              )}
            </IconPopover>
          </div>
        </div>
      </Group>
      {obj.type === 'text' && (
        <Group label="Fit">
          <div className="format-row" role="radiogroup" aria-label="Autofit">
            {(
              [
                ['none', 'Fixed size', 'fitFixed'],
                ['shrinkText', 'Resize text to fit', 'fitShrink'],
                ['growShape', 'Grow box to fit', 'fitGrow'],
              ] as const
            ).map(([value, label, icon]) => (
              <IconButton
                key={value}
                label={label}
                icon={icon}
                pressed={obj.props.autofit === value}
                onClick={() =>
                  getEditorState().open?.history.execute('object.update', {
                    objectId: obj.id,
                    changes: { props: { autofit: value } },
                  })
                }
              />
            ))}
          </div>
        </Group>
      )}
    </>
  );
}

/** Picks the layout the current slide uses, adding the placeholders it lacks. */
function LayoutChooser() {
  const { open, view, selectedSlideId } = useEditor();
  if (!open || view !== 'slide') return null;
  const current = currentSlide(open.project, selectedSlideId);
  if (!current) return null;
  // Slides use slide masters' layouts only; the feedback master's are for feedback layers (P7.5).
  const layouts = open.project.masters
    .filter((master) => master.kind === 'slide')
    .flatMap((master) =>
      master.layouts.map((layout) => ({ layout, label: `${master.name} › ${layout.name}` })),
    );
  return (
    <select
      className="ribbon-select ribbon-stack-select"
      aria-label="Slide layout"
      disabled={layouts.length === 0}
      title={layouts.length === 0 ? 'Add a master in Master View first' : undefined}
      value={current.slide.layoutId ?? ''}
      onChange={(event) => {
        const chosen = layouts.find((each) => each.layout.id === event.target.value);
        open.history.execute('slide.setLayout', {
          slideId: current.slide.id,
          layoutId: chosen?.layout.id ?? null,
          objects: chosen ? placeholdersMissingFrom(chosen.layout, current.slide) : [],
        });
      }}
    >
      <option value="">No layout</option>
      {layouts.map(({ layout, label }) => (
        <option key={layout.id} value={layout.id}>
          {label}
        </option>
      ))}
    </select>
  );
}

function HomeTab() {
  const painter = useFormatPainter();
  const { selection, selectedSlideId, open } = useEditor();
  const [finding, setFinding] = useState(false);
  // The slide shown: the first, until another is chosen.
  const shown = open ? currentSlide(open.project, selectedSlideId) : undefined;
  // Focus is on the ribbon button after arming, so Escape is watched on the window.
  useEffect(() => {
    if (!painter.armed) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') cancelFormatPainter();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [painter.armed]);
  const selectedOne = () => {
    const { open: o, selection: sel } = getEditorState();
    if (!o || sel.length !== 1) return undefined;
    return o.history.project.scenes
      .flatMap((sc) => sc.slides)
      .flatMap((sl) => sl.baseLayer.objects)
      .find((x) => x.id === sel[0]);
  };
  const canPick = canPickFormat(selection.length === 1 ? selectedOne() : undefined);
  // The Animation Painter shares the painter (B17); this button is for formatting.
  const formatArmed = painter.armed && !painter.animations;
  const pick = (lock: boolean) => {
    const found = selectedOne();
    if (found) pickFormat(found, lock);
  };
  return (
    <>
      <Group label={t('ribbon.clipboard')} icon="clipboard">
        <Command icon="clipboard" label={t('ribbon.paste')} />
        <Stack>
          <Command small icon="cut" label={t('ribbon.cut')} />
          <Command small icon="copy" label={t('ribbon.copy')} />
          <Command
            small
            icon="copy"
            label={formatArmed ? 'Cancel Painter' : 'Format Painter'}
            onClick={
              canPick
                ? () => (formatArmed ? cancelFormatPainter() : pick(false))
                : formatArmed
                  ? cancelFormatPainter
                  : undefined
            }
            onDoubleClick={canPick ? () => pick(true) : undefined}
            pressed={formatArmed}
          />
        </Stack>
      </Group>
      <Group label={t('ribbon.slides')} icon="slidePlus">
        <Command icon="slidePlus" label={t('ribbon.newSlide')} onClick={editor.addSlide} />
        <Stack>
          <Command
            small
            icon="copy"
            label={t('ribbon.duplicateSlide')}
            onClick={shown ? () => overview.duplicateSlide(shown.slide.id) : undefined}
          />
          <Command
            small
            icon="order"
            label={t('ribbon.tabOrder')}
            onClick={() => {
              // With the slide's accessibility, in the Accessibility tab (B40, B49).
              ui.setCollapsed('right', false);
              editor.showRightScope('course');
            }}
          />
          <LayoutChooser />
        </Stack>
      </Group>
      <TextGroups />
      <Group label={t('ribbon.editing')} icon="find">
        <Command
          icon="find"
          label={t('ribbon.findReplace')}
          short={t('ribbon.find')}
          onClick={open ? () => setFinding(true) : undefined}
        />
      </Group>
      {finding && open && <FindReplaceDialog open={open} onClose={() => setFinding(false)} />}
      {/* Named styles (B39). */}
      <StylesGroup />
      <Group label={t('ribbon.arrange')} icon="align">
        <Stack>
          <Command small icon="group" label={t('ribbon.group')} onClick={stage.group} />
          <Command small icon="ungroup" label={t('ribbon.ungroup')} onClick={stage.ungroup} />
        </Stack>
        <Stack>
          <Command small icon="lock" label={t('ribbon.lock')} onClick={stage.lockSelection} />
          <Command small icon="unlock" label={t('ribbon.unlockAll')} onClick={stage.unlockAll} />
        </Stack>
        <Stack>
          <CommandMenu
            small
            icon="align"
            label={t('ribbon.align')}
            items={[
              { label: 'Align Left', onClick: () => stage.align('left') },
              { label: 'Align Centre', onClick: () => stage.align('centre') },
              { label: 'Align Right', onClick: () => stage.align('right') },
              { label: 'Align Top', onClick: () => stage.align('top') },
              { label: 'Align Middle', onClick: () => stage.align('middle') },
              { label: 'Align Bottom', onClick: () => stage.align('bottom') },
              { label: 'Distribute Horizontally', onClick: () => stage.distribute('horizontal') },
              { label: 'Distribute Vertically', onClick: () => stage.distribute('vertical') },
            ]}
          />
          <CommandMenu
            small
            icon="order"
            label={t('ribbon.order')}
            items={[
              { label: 'Bring to Front', onClick: () => stage.reorder('front') },
              { label: 'Bring Forward', onClick: () => stage.reorder('forward') },
              { label: 'Send Backward', onClick: () => stage.reorder('backward') },
              { label: 'Send to Back', onClick: () => stage.reorder('back') },
            ]}
          />
        </Stack>
      </Group>
    </>
  );
}

/** Font and Paragraph with no text selected: in place, so the ribbon does not jump about, but dimmed. */
function DimmedTextGroups() {
  const hint = 'Select an object with text, or edit its text';
  return (
    <>
      <Group label="Font">
        <fieldset className="ribbon-fieldset" disabled title={hint}>
          <div className="format-rows">
            <div className="format-row">
              <select className="ribbon-select" aria-label="Font">
                <option>Font</option>
              </select>
              <input className="ribbon-input ribbon-number" aria-label="Font size" size={3} />
              <button type="button" className="choices-button" aria-label="All sizes">
                ▾
              </button>
            </div>
            <div className="format-row">
              <button className="ribbon-button small icon-only" aria-label="Bold">
                <strong>B</strong>
              </button>
              <button className="ribbon-button small icon-only" aria-label="Italic">
                <em>I</em>
              </button>
              <button className="ribbon-button small icon-only" aria-label="Underline">
                <u>U</u>
              </button>
            </div>
          </div>
        </fieldset>
      </Group>
      <Group label="Paragraph">
        <fieldset className="ribbon-fieldset" disabled title={hint}>
          <div className="format-rows">
            <div className="format-row">
              <button className="ribbon-button small icon-only" aria-label="Align left">
                <Icon name="alignLeft" />
              </button>
              <button className="ribbon-button small icon-only" aria-label="Centre">
                <Icon name="alignCenter" />
              </button>
              <button className="ribbon-button small icon-only" aria-label="Align right">
                <Icon name="alignRight" />
              </button>
              <button className="ribbon-button small icon-only" aria-label="Justify">
                <Icon name="alignJustify" />
              </button>
            </div>
            <div className="format-row">
              <button className="ribbon-button small icon-only" aria-label="Bulleted list">
                <Icon name="listBullet" />
              </button>
              <button className="ribbon-button small icon-only" aria-label="Numbered list">
                <Icon name="listNumber" />
              </button>
            </div>
          </div>
        </fieldset>
      </Group>
    </>
  );
}

interface MenuItem {
  label: string;
  onClick: () => void;
}

/** A ribbon command that opens a list of related commands. */
/** The question slides Insert → Question makes (docs/briefs/P7.2-graded-types.md). */
const QUESTION_KINDS: [Question['kind'], string][] = [
  ['multipleChoice', 'Multiple Choice'],
  ['multipleResponse', 'Multiple Response'],
  ['trueFalse', 'True or False'],
  ['fillInBlank', 'Fill in the Blank'],
  ['numeric', 'Numeric'],
  ['matchingDropdown', 'Matching (Dropdowns)'],
  ['sequenceDropdown', 'Sequence (Dropdowns)'],
  ['wordBank', 'Word Bank'],
  ['matchingDrag', 'Matching (Drag and Drop)'],
  ['sequenceDrag', 'Sequence (Drag and Drop)'],
  ['hotspot', 'Hotspot'],
];

/** What Insert → Convert Slide makes of the current slide (docs/briefs/P7.4-freeform-questions.md). */
const FREEFORM_KINDS: [FreeformKind, string][] = [
  ['freePickOne', 'Pick One'],
  ['freePickMany', 'Pick Many'],
  ['freeDrag', 'Drag and Drop'],
  ['freeText', 'Text Entry'],
  ['freeHotspot', 'Hotspot'],
  ['freeKey', 'Shortcut Key'],
];

/** The survey question slides Insert → Survey makes (docs/briefs/P7.3-survey-types.md). */
const SURVEY_KINDS: [Question['kind'], string][] = [
  ['likert', 'Likert'],
  ['pickOne', 'Pick One'],
  ['pickMany', 'Pick Many'],
  ['shortAnswer', 'Short Answer'],
  ['essay', 'Essay'],
  ['howMany', 'How Many'],
  ['whichWord', 'Which Word'],
  ['ranking', 'Ranking'],
];

export function CommandMenu({
  icon,
  label,
  items,
  small,
}: {
  icon: IconName;
  label: string;
  items: readonly MenuItem[];
  /** A row with a small icon, to stack (B17). */
  small?: boolean;
}) {
  const [place, setPlace] = useState<CSSProperties | null>(null);
  const open = place !== null;
  const container = useRef<HTMLDivElement>(null);
  useDismiss(
    container,
    open,
    () => setPlace(null),
    () => setPlace(popupPlace(container)),
  );

  return (
    <div className="gallery" ref={container}>
      <button
        className={small ? 'ribbon-button compact' : 'ribbon-button'}
        aria-label={label}
        title={small ? label : undefined}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setPlace(open ? null : popupPlace(container))}
      >
        <Icon name={icon} size={small ? 16 : 20} />
        <span>{shownName(label)}</span>
      </button>
      {place && (
        <div
          className="menu-panel"
          role="menu"
          aria-label={label}
          data-testid={`menu-${label.toLowerCase()}`}
          style={place}
        >
          {items.map((item) => (
            <button
              key={item.label}
              role="menuitem"
              className="menu-item"
              onClick={() => {
                setPlace(null);
                item.onClick();
              }}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function InsertTab() {
  const reportError = (error: unknown) =>
    editor.showError(error instanceof Error ? error.message : String(error));
  return (
    <>
      <Group label={t('ribbon.slide')} icon="slidePlus">
        <Stack>
          <Command small icon="slidePlus" label={t('ribbon.newSlide')} onClick={editor.addSlide} />
          <Command small icon="slidePlus" label={t('ribbon.slideLayer')} onClick={addSlideLayer} />
          <Command
            small
            icon="zoomRegion"
            label={t('ribbon.zoomRegion')}
            onClick={stage.insertZoomRegion}
          />
        </Stack>
      </Group>
      <Group label={t('ribbon.media')} icon="image">
        <Command
          icon="image"
          label={t('ribbon.picture')}
          onClick={() => void stage.insertPictureFromFile()}
        />
        <ShapeGallery />
        {/* Pictures, then sound and film, then from elsewhere (B49): two to a column. */}
        <Stack>
          <Command
            small
            icon="icons"
            label={t('ribbon.icons')}
            onClick={() => editor.setLibraryOpen(true)}
          />
          <CommandMenu
            small
            icon="caption"
            label={t('ribbon.caption')}
            items={[
              { label: 'Rounded Callout', onClick: () => stage.insertCallout('rounded') },
              { label: 'Square Callout', onClick: () => stage.insertCallout('square') },
              { label: 'Oval Callout', onClick: () => stage.insertCallout('oval') },
              { label: 'Cloud Callout', onClick: () => stage.insertCallout('cloud') },
            ]}
          />
        </Stack>
        <Stack>
          <Command
            small
            icon="video"
            label={t('ribbon.video')}
            onClick={() => void stage.insertVideoFromFile().catch(reportError)}
          />
          <Command
            small
            icon="audio"
            label={t('ribbon.audio')}
            onClick={() => void stage.insertAudioFromFile().catch(reportError)}
          />
        </Stack>
        <Stack>
          <Command
            small
            icon="microphone"
            label={t('ribbon.recordAudio')}
            onClick={() => editor.setRecordingOpen(true)}
          />
          <Command
            small
            icon="speech"
            label={t('ribbon.textToSpeech')}
            onClick={() => editor.openSpeech(null)}
          />
        </Stack>
        <Stack>
          <CommandMenu
            small
            icon="web"
            label={t('ribbon.webObject')}
            items={[
              { label: 'From a Web Address', onClick: stage.insertWebAddress },
              { label: 'From a Folder…', onClick: () => void stage.insertWebFolder() },
            ]}
          />
          <Command
            small
            icon="importMedia"
            label={t('ribbon.importMedia')}
            onClick={() => void editor.importAssets()}
          />
        </Stack>
      </Group>
      <Group label={t('ribbon.text')} icon="text">
        <Command icon="text" label={t('ribbon.textBox')} onClick={stage.insertTextBox} />
        <Stack>
          <Command small icon="table" label={t('ribbon.table')} onClick={stage.insertTable} />
          <SymbolCommand small />
          <HyperlinkCommand small />
        </Stack>
      </Group>
      <Group label={t('ribbon.interactiveObjects')} icon="button">
        <Command icon="button" label={t('ribbon.button')} onClick={stage.insertButton} />
        <Stack>
          <CommandMenu
            small
            icon="field"
            label={t('ribbon.dataEntry')}
            items={[
              { label: 'Text Entry', onClick: () => stage.insertField(false) },
              { label: 'Numeric Entry', onClick: () => stage.insertField(true) },
              { label: 'Checkbox', onClick: stage.insertCheckbox },
              { label: 'Radio Button', onClick: stage.insertRadio },
              { label: 'Slider', onClick: stage.insertSlider },
              { label: 'Dial', onClick: stage.insertDial },
            ]}
          />
          <Command small icon="hotspot" label={t('ribbon.hotspot')} onClick={stage.insertHotspot} />
          <Command small icon="marker" label={t('ribbon.marker')} onClick={stage.insertMarker} />
        </Stack>
        <Stack>
          <Command
            small
            icon="scroll"
            label={t('ribbon.scrollingPanel')}
            onClick={stage.scrollingPanel}
          />
          <Command
            small
            icon="panorama"
            label={t('ribbon.360Image')}
            onClick={() => void stage.insertPanoramaFromFile()}
          />
          <Command
            small
            icon="transition"
            label={t('ribbon.trigger')}
            onClick={() => {
              ui.setCollapsed('right', false);
              editor.askNewTrigger();
            }}
          />
        </Stack>
        <Stack>
          <Command
            small
            icon="variable"
            label={t('ribbon.variables')}
            onClick={() => editor.setVariablesOpen(true)}
          />
        </Stack>
      </Group>
    </>
  );
}

/** Slides: making them, quizzing, and recording the screen (B17). */
function SlidesTab() {
  return (
    <>
      <Group label={t('ribbon.slide')} icon="slidePlus">
        <Command icon="slidePlus" label={t('ribbon.newSlide')} onClick={editor.addSlide} />
        <Stack>
          <Command
            small
            icon="slide"
            label={t('ribbon.newFromTemplate')}
            onClick={() => editor.setTemplatesOpen(true)}
          />
          <Command
            small
            icon="overview"
            label={t('ribbon.importSlides')}
            onClick={() => void editor.openSlideSource()}
          />
        </Stack>
      </Group>
      <Group label={t('ribbon.quizzing')} icon="question">
        <CommandMenu
          icon="question"
          label={t('ribbon.question')}
          items={[
            ...QUESTION_KINDS.map(([kind, label]) => ({
              label,
              onClick: () => editor.addQuestionSlide(kind),
            })),
            // Questions drawn from a bank as the course plays (P7.6).
            { label: 'Draw from Question Bank', onClick: () => editor.addDrawSlide() },
            // Adds up the questions, with a score and a pass mark (P7.7).
            { label: 'Result Slide', onClick: () => editor.addResultSlide() },
          ]}
        />
        <Stack>
          <CommandMenu
            small
            icon="survey"
            label={t('ribbon.survey')}
            items={SURVEY_KINDS.map(([kind, label]) => ({
              label,
              onClick: () => editor.addQuestionSlide(kind),
            }))}
          />
          <CommandMenu
            small
            icon="convert"
            label={t('ribbon.convertSlide')}
            items={FREEFORM_KINDS.map(([kind, label]) => ({
              label,
              onClick: () => editor.convertSlide(kind),
            }))}
          />
          <Command
            small
            icon="question"
            label={t('ribbon.questionBank')}
            onClick={() => editor.addBank()}
          />
        </Stack>
      </Group>
      <Group label={t('ribbon.record')} icon="screen">
        <Command
          icon="screen"
          label={t('ribbon.screenRecording')}
          onClick={() => editor.setScreenRecordingOpen(true)}
        />
      </Group>
    </>
  );
}

/**
 * Design → Background (B17, format 41): the current slide's own background — the theme's,
 * a colour, a gradient or a picture from the project's media — and Hide Layout Objects.
 */
function BackgroundGroup() {
  const { open, view, selectedSlideId } = useEditor();
  const current =
    open && view === 'slide' ? currentSlide(open.project, selectedSlideId) : undefined;
  if (!open || !current) {
    return (
      <Group label="Background">
        <p className="ribbon-hint">Backgrounds belong to slides, in Slide View.</p>
      </Group>
    );
  }
  const { slide } = current;
  const { background, hideLayoutObjects } = slide.properties;
  const set = (properties: { background?: Fill | null; hideLayoutObjects?: boolean }) =>
    open.history.execute('slide.setProperties', { slideId: slide.id, properties });
  const pictures = Object.entries(open.project.assets).filter(([, meta]) => meta.kind === 'image');
  const kind = background?.kind ?? 'theme';
  const literal = (color: unknown, fallback: string) =>
    typeof color === 'string' && /^#[0-9a-f]{6}$/i.test(color) ? color : fallback;
  const solid = background?.kind === 'solid' ? literal(background.color, '#ffffff') : '#ffffff';
  const stops =
    background?.kind === 'gradient'
      ? [
          literal(background.stops[0]?.color, '#ffffff'),
          literal(background.stops.at(-1)?.color, '#000000'),
        ]
      : ['#ffffff', '#c8d3e6'];
  const angle = background?.kind === 'gradient' ? background.angle : 90;
  const gradient = (from: string, to: string, degrees: number): Fill => ({
    kind: 'gradient',
    angle: degrees,
    stops: [
      { offset: 0, color: from },
      { offset: 1, color: to },
    ],
  });
  return (
    <Group label="Background" icon="palette">
      <Stack>
        <IconPopover label="Background" icon="palette" compact>
          {() => (
            <div className="background-popover" role="group" aria-label="Slide background">
              <label className="field">
                <span>Fill</span>
                <select
                  aria-label="Background fill"
                  value={kind === 'solid' ? 'solid' : kind === 'none' ? 'theme' : kind}
                  onChange={(event) => {
                    const choice = event.target.value;
                    if (choice === 'theme') set({ background: null });
                    else if (choice === 'solid')
                      set({ background: { kind: 'solid', color: solid } });
                    else if (choice === 'gradient')
                      set({ background: gradient(stops[0]!, stops[1]!, angle) });
                    else if (choice === 'image' && pictures[0])
                      set({ background: { kind: 'image', asset: pictures[0][0] } });
                  }}
                >
                  <option value="theme">The theme’s</option>
                  <option value="solid">Colour</option>
                  <option value="gradient">Gradient</option>
                  <option value="image" disabled={pictures.length === 0}>
                    Picture
                  </option>
                </select>
              </label>
              {background?.kind === 'solid' && (
                <label className="field">
                  <span>Colour</span>
                  <input
                    type="color"
                    aria-label="Background colour"
                    value={solid}
                    onChange={(event) =>
                      set({ background: { kind: 'solid', color: event.target.value } })
                    }
                  />
                </label>
              )}
              {background?.kind === 'gradient' && (
                <>
                  <label className="field">
                    <span>From</span>
                    <input
                      type="color"
                      aria-label="Gradient from"
                      value={stops[0]}
                      onChange={(event) =>
                        set({ background: gradient(event.target.value, stops[1]!, angle) })
                      }
                    />
                  </label>
                  <label className="field">
                    <span>To</span>
                    <input
                      type="color"
                      aria-label="Gradient to"
                      value={stops[1]}
                      onChange={(event) =>
                        set({ background: gradient(stops[0]!, event.target.value, angle) })
                      }
                    />
                  </label>
                  <label className="field">
                    <span>Direction</span>
                    <select
                      aria-label="Gradient direction"
                      value={angle}
                      onChange={(event) =>
                        set({
                          background: gradient(stops[0]!, stops[1]!, Number(event.target.value)),
                        })
                      }
                    >
                      <option value={0}>Left to right</option>
                      <option value={90}>Top to bottom</option>
                      <option value={45}>Diagonal</option>
                    </select>
                  </label>
                </>
              )}
              {background?.kind === 'image' && (
                <label className="field">
                  <span>Picture</span>
                  <select
                    aria-label="Background picture"
                    value={background.asset}
                    onChange={(event) =>
                      set({ background: { kind: 'image', asset: event.target.value } })
                    }
                  >
                    {pictures.map(([hash, meta]) => (
                      <option key={hash} value={hash}>
                        {meta.fileName}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {pictures.length === 0 && (
                <p className="muted link-hint">
                  For a picture, bring one in first with Insert → Import Media.
                </p>
              )}
            </div>
          )}
        </IconPopover>
        <Command
          small
          icon="offSlideHide"
          label="Hide Layout Objects"
          pressed={hideLayoutObjects}
          onClick={() => set({ hideLayoutObjects: !hideLayoutObjects })}
        />
      </Stack>
    </Group>
  );
}

function DesignTab() {
  const { open } = useEditor();
  const { themePresets } = useSettings();
  const [showTheme, setShowTheme] = useState(false);
  const [showFontImport, setShowFontImport] = useState(false);
  const [showStage, setShowStage] = useState(false);
  const [showTracking, setShowTracking] = useState(false);
  const [showPlayer, setShowPlayer] = useState(false);
  return (
    <>
      <Group label="Stage" icon="stageSize">
        <Command
          icon="stageSize"
          label="Stage Size"
          onClick={open ? () => setShowStage(true) : undefined}
        />
        {/* The phone layout (B43): on, the stage can show Desktop or Phone. */}
        <Command
          icon="phone"
          label="Phone Layout"
          pressed={Boolean(open?.project.phone)}
          onClick={
            open
              ? () => {
                  const on = open.project.phone === null;
                  open.history.execute('project.setPhone', {
                    phone: on ? { ...PHONE_SIZE } : null,
                  });
                  if (!on) editor.setDevice('desktop');
                }
              : undefined
          }
        />
      </Group>
      <Group label="Theme" icon="palette">
        {open && (
          <div className="theme-presets" role="radiogroup" aria-label="Ready-made themes">
            {THEME_PRESETS.map((preset) => (
              <button
                key={preset.name}
                role="radio"
                className="theme-preset"
                aria-checked={isPreset(open.project.theme, preset)}
                aria-label={`${preset.name} theme`}
                title={`${preset.name}: ${preset.theme.fonts.heading} and ${preset.theme.fonts.body}`}
                style={{ background: preset.theme.colors.background }}
                onClick={() =>
                  open.history.execute('project.updateTheme', {
                    colors: { ...preset.theme.colors },
                    fonts: { ...preset.theme.fonts },
                  })
                }
              >
                {(['accent1', 'accent2', 'accent3', 'accent4'] as const).map((slot) => (
                  <span key={slot} style={{ background: preset.theme.colors[slot] }} />
                ))}
              </button>
            ))}
            {/* The author's own (B46), after the ready-made ones. */}
            {themePresets.map((preset) => (
              <button
                key={`saved-${preset.name}`}
                role="radio"
                className="theme-preset theme-preset-saved"
                aria-checked={isPreset(open.project.theme, preset)}
                aria-label={`${preset.name} theme (saved)`}
                title={`${preset.name} (saved): ${preset.theme.fonts.heading} and ${preset.theme.fonts.body}`}
                style={{ background: preset.theme.colors.background }}
                onClick={() =>
                  open.history.execute('project.updateTheme', {
                    colors: { ...preset.theme.colors },
                    fonts: { ...preset.theme.fonts },
                  })
                }
              >
                {(['accent1', 'accent2', 'accent3', 'accent4'] as const).map((slot) => (
                  <span key={slot} style={{ background: preset.theme.colors[slot] }} />
                ))}
              </button>
            ))}
          </div>
        )}
        <Stack>
          <Command
            small
            icon="palette"
            label="Colours"
            onClick={open ? () => setShowTheme(true) : undefined}
          />
          <Command
            small
            icon="fonts"
            label="Fonts"
            onClick={open ? () => setShowTheme(true) : undefined}
          />
          <Command
            small
            icon="fonts"
            label="Import Font…"
            onClick={open ? () => setShowFontImport(true) : undefined}
          />
        </Stack>
      </Group>
      <BackgroundGroup />
      <Group label="Course" icon="tracking">
        <Command
          icon="settings"
          label={t('course.open')}
          onClick={open ? () => editor.showCourseSettings('overview') : undefined}
        />
        <Stack>
          <Command
            small
            icon="tracking"
            label="Tracking"
            onClick={open ? () => setShowTracking(true) : undefined}
          />
          <Command
            small
            icon="player"
            label="Player…"
            onClick={open ? () => setShowPlayer(true) : undefined}
          />
          <Command
            small
            icon="translate"
            label="Translation…"
            onClick={open ? () => editor.setTranslationOpen(true) : undefined}
          />
        </Stack>
      </Group>
      {showTheme && open && <ThemeDialog open={open} onClose={() => setShowTheme(false)} />}
      {showFontImport && open && (
        <FontImportDialog open={open} onClose={() => setShowFontImport(false)} />
      )}
      {showStage && open && <StageSizeDialog open={open} onClose={() => setShowStage(false)} />}
      {showTracking && open && (
        <TrackingDialog open={open} onClose={() => setShowTracking(false)} />
      )}
      {showPlayer && open && <PlayerDialog onClose={() => setShowPlayer(false)} />}
    </>
  );
}

function ThemeDialog({
  open,
  onClose,
}: {
  open: NonNullable<ReturnType<typeof getEditorState>['open']>;
  onClose: () => void;
}) {
  const theme = open.history.project.theme;
  const [colors, setColors] = useState({ ...theme.colors });
  // What each colour is for, and the colours new objects start in (B56).
  const [names, setNames] = useState<Record<string, string>>({ ...theme.names });
  const [uses, setUses] = useState<Record<string, string>>({ ...theme.uses });
  const [heading, setHeading] = useState(theme.fonts.heading);
  const [body, setBody] = useState(theme.fonts.body);
  const [saveName, setSaveName] = useState('');
  const { themePresets } = useSettings();
  const installed = useInstalledFonts();
  const fontChoices = [
    ...new Set([
      ...importedFonts(open.history.project).map((font) => font.family),
      ...COMMON_FONTS,
      ...installed,
    ]),
  ];
  useEffect(() => {
    void loadInstalledFonts();
  }, []);
  const named = Object.fromEntries(
    Object.entries(names)
      .map(([slot, name]) => [slot, name.trim()] as const)
      .filter(([, name]) => name !== ''),
  );
  const chosen = () => ({
    colors,
    fonts: { heading: heading.trim() || 'Inter', body: body.trim() || 'Inter' },
    names: named as Theme['names'],
    uses: Object.fromEntries(Object.entries(uses).filter(([, slot]) => slot)) as Theme['uses'],
  });
  return (
    <div className="dialog-backdrop" role="presentation">
      <div className="dialog" role="dialog" aria-label="Theme" data-testid="theme-dialog">
        <h2>Theme</h2>
        <h3>Colours</h3>
        <p className="muted">
          Name a colour by what it is for, such as &ldquo;Primary button&rdquo;: the name shows
          wherever colours are chosen.
        </p>
        <div className="theme-colour-list">
          {(Object.keys(colors) as Array<keyof typeof colors>).map((slot) => (
            <div key={slot} className="theme-colour-row">
              <input
                type="color"
                aria-label={`Theme colour ${slot}`}
                value={colors[slot].slice(0, 7)}
                onChange={(e) => setColors({ ...colors, [slot]: e.target.value })}
              />
              <input
                aria-label={`Name for ${slot}`}
                placeholder={themeSlotLabel(slot)}
                maxLength={40}
                value={names[slot] ?? ''}
                onChange={(e) => setNames({ ...names, [slot]: e.target.value })}
              />
            </div>
          ))}
        </div>
        <h3>New objects</h3>
        <p className="muted">
          The theme colour each kind starts in. A default style, if set, comes first.
        </p>
        <div className="field-grid">
          {(
            [
              ['shape', 'Shapes'],
              ['button', 'Buttons'],
              ['buttonHover', 'Buttons, pointed at'],
            ] as const
          ).map(([use, label]) => (
            <label key={use} className="field">
              <span>{label}</span>
              <select
                aria-label={`New ${label.toLowerCase()} colour`}
                value={uses[use] ?? ''}
                onChange={(e) => setUses({ ...uses, [use]: e.target.value })}
              >
                <option value="">{use === 'buttonHover' ? 'No hover colour' : 'As now'}</option>
                {(Object.keys(colors) as Array<keyof typeof colors>).map((slot) => (
                  <option key={slot} value={slot}>
                    {named[slot] ?? themeSlotLabel(slot)}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
        <h3>Fonts</h3>
        <label className="field">
          <span>Heading font</span>
          <span className="field-with-choices">
            <input
              aria-label="Theme heading font"
              list="theme-font-choices"
              value={heading}
              onChange={(e) => setHeading(e.target.value)}
            />
            <ChoicesButton
              label="All heading fonts"
              testId="heading-font-choices"
              choices={fontChoices}
              onChoose={setHeading}
            />
          </span>
        </label>
        <label className="field">
          <span>Body font</span>
          <span className="field-with-choices">
            <input
              aria-label="Theme body font"
              list="theme-font-choices"
              value={body}
              onChange={(e) => setBody(e.target.value)}
            />
            <ChoicesButton
              label="All body fonts"
              testId="body-font-choices"
              choices={fontChoices}
              onChoose={setBody}
            />
          </span>
        </label>
        {/* Type a name, or pick one: common fonts first, then the ones installed here (B46). */}
        <datalist id="theme-font-choices" data-testid="theme-font-choices">
          {fontChoices.map((font) => (
            <option key={font} value={font} />
          ))}
        </datalist>
        <p className="muted">{INSTALLED_FONT_NOTE}</p>
        <h3>Saved themes</h3>
        <p className="muted">
          Keep these colours and fonts to use in any project on this computer.
        </p>
        <div className="theme-save">
          <input
            aria-label="Saved theme name"
            placeholder="Name"
            maxLength={60}
            value={saveName}
            onChange={(e) => setSaveName(e.target.value)}
          />
          <button
            type="button"
            disabled={saveName.trim() === ''}
            onClick={() => {
              ui.saveThemePreset({ name: saveName.trim(), theme: chosen() });
              setSaveName('');
            }}
          >
            Save Theme
          </button>
        </div>
        {themePresets.length > 0 && (
          <ul className="theme-saved-list" data-testid="saved-themes">
            {themePresets.map((preset) => (
              <li key={preset.name}>
                <span>{preset.name}</span>
                <button
                  type="button"
                  aria-label={`Delete the saved theme ${preset.name}`}
                  onClick={() => ui.deleteThemePreset(preset.name)}
                >
                  Delete
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="dialog-actions">
          <button type="button" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              open.history.execute('project.updateTheme', chosen());
              onClose();
            }}
          >
            Apply
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * Design → Import Font… (B47): the licence reminder, the fonts imported so far, and the file
 * dialog. The fonts are project media like any other; text uses them by name.
 */
function FontImportDialog({
  open,
  onClose,
}: {
  open: NonNullable<ReturnType<typeof getEditorState>['open']>;
  onClose: () => void;
}) {
  const fonts = importedFonts(open.history.project);
  return (
    <div className="dialog-backdrop" role="presentation">
      <div
        className="dialog font-import-dialog"
        role="dialog"
        aria-label="Import font"
        data-testid="font-import-dialog"
        onKeyDown={(event) => {
          if (event.key === 'Escape') onClose();
        }}
      >
        <h2>Import Font</h2>
        <p>
          Bring in a font file (.ttf, .otf, .woff or .woff2) and it travels with the course: in the
          editor, in Preview and in the published course. Choose it in the Font list or as a theme
          font, under the name shown here.
        </p>
        <p className="font-licence" data-testid="font-licence">
          {FONT_LICENCE_NOTE}
        </p>
        {fonts.length > 0 ? (
          <ul className="font-import-list" data-testid="imported-fonts">
            {fonts.map((font) => (
              <li key={font.hash} style={{ fontFamily: `"${font.family}", sans-serif` }}>
                {font.family}
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted">No fonts imported yet.</p>
        )}
        <div className="dialog-actions">
          <button type="button" onClick={onClose}>
            Close
          </button>
          <button type="button" onClick={() => void editor.importAssets()}>
            Choose Font Files…
          </button>
        </div>
      </div>
    </div>
  );
}

function StageSizeDialog({
  open,
  onClose,
}: {
  open: NonNullable<ReturnType<typeof getEditorState>['open']>;
  onClose: () => void;
}) {
  const stage = open.history.project.stage;
  // Kept as typed: forcing a number on every keystroke turned an emptied field into "1".
  const [width, setWidth] = useState(String(stage.width));
  const [height, setHeight] = useState(String(stage.height));
  const size = (text: string) => Math.round(Number(text));
  const valid = (text: string) =>
    /^\d+$/.test(text.trim()) && size(text) >= 1 && size(text) <= 10000;
  const [mode, setMode] = useState<'keep' | 'scale'>('scale');
  return (
    <div className="dialog-backdrop" role="presentation">
      <div className="dialog" role="dialog" aria-label="Stage size" data-testid="stage-size-dialog">
        <h2>Stage size</h2>
        <label className="field">
          <span>Width</span>
          <input
            inputMode="numeric"
            aria-label="Stage width"
            aria-invalid={!valid(width)}
            value={width}
            onChange={(e) => setWidth(e.target.value.replace(/[^0-9]/g, ''))}
          />
        </label>
        <label className="field">
          <span>Height</span>
          <input
            inputMode="numeric"
            aria-label="Stage height"
            aria-invalid={!valid(height)}
            value={height}
            onChange={(e) => setHeight(e.target.value.replace(/[^0-9]/g, ''))}
          />
        </label>
        <fieldset>
          <legend>Existing content</legend>
          <label>
            <input
              type="radio"
              name="stage-mode"
              checked={mode === 'scale'}
              onChange={() => setMode('scale')}
            />
            Scale content to new stage
          </label>
          <label>
            <input
              type="radio"
              name="stage-mode"
              checked={mode === 'keep'}
              onChange={() => setMode('keep')}
            />
            Keep content size (crop/margins)
          </label>
        </fieldset>
        <div className="dialog-actions">
          <button type="button" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            disabled={!valid(width) || !valid(height)}
            onClick={() => {
              open.history.execute('project.setStageSize', {
                width: size(width),
                height: size(height),
                mode,
              });
              onClose();
            }}
          >
            Apply
          </button>
        </div>
      </div>
    </div>
  );
}

/** The View tab's four views (B31): the title bar's three, and the feedback master. */
type ViewChoice = 'overview' | 'slide' | 'master' | 'feedbackMaster';

function ViewTab() {
  const { layout, theme, view } = useSettings();
  const { open, view: showing, masterTargetId, zoom } = useEditor();
  const feedbackMaster = open ? feedbackMasterOf(open.project) : undefined;
  // In the feedback master (the master or one of its layouts), the tab marks Feedback Master;
  // the title bar still marks Master View, which it is part of.
  const inFeedbackMaster =
    showing === 'master' &&
    !!feedbackMaster &&
    (masterTargetId === feedbackMaster.id ||
      feedbackMaster.layouts.some((each) => each.id === masterTargetId));
  // Master View on the tab is the slide masters: the last one edited if it was one, else the first.
  const inMaster = (id: string | null) =>
    open?.project.masters.find(
      (master) => master.id === id || master.layouts.some((each) => each.id === id),
    );
  const slideMaster =
    inMaster(masterTargetId)?.kind !== 'feedback' && masterTargetId
      ? masterTargetId
      : open?.project.masters.find((master) => master.kind !== 'feedback')?.id;
  const current: ViewChoice =
    showing === 'master' ? (inFeedbackMaster ? 'feedbackMaster' : 'master') : showing;
  const choices: { key: ViewChoice; icon: IconName; label: string; choose?: () => void }[] = [
    {
      key: 'overview',
      icon: 'overview',
      label: t('topBar.overview'),
      choose: () => editor.setView('overview'),
    },
    {
      key: 'slide',
      icon: 'slide',
      label: t('topBar.slideView'),
      choose: () => editor.setView('slide'),
    },
    {
      key: 'master',
      icon: 'master',
      label: t('topBar.masterView'),
      choose: () => editor.openMaster(slideMaster),
    },
    {
      key: 'feedbackMaster',
      icon: 'master',
      label: t('ribbon.feedbackMaster'),
      choose: feedbackMaster ? () => editor.openMaster(feedbackMaster.id) : undefined,
    },
  ];
  return (
    <>
      {/* Every view in one place (B31), as well as in the title bar: an author who changes view
          here can come back from here. Radios, as one view shows at a time. */}
      <Group label={t('ribbon.views')} icon="master">
        <div
          className="ribbon-stack ribbon-columns"
          role="radiogroup"
          aria-label={t('ribbon.views')}
          data-testid="view-choices"
        >
          {choices.map((choice) => (
            <button
              key={choice.key}
              className="ribbon-button compact"
              role="radio"
              aria-checked={current === choice.key}
              aria-label={choice.label}
              title={choice.label}
              disabled={!choice.choose}
              onClick={choice.choose}
            >
              <Icon name={choice.icon} />
              <span>{choice.label}</span>
            </button>
          ))}
        </div>
      </Group>
      <Group label={t('ribbon.zoom')} icon="zoomFit">
        <Stack>
          <Command
            small
            icon="zoomFit"
            label={t('ribbon.zoomFit')}
            pressed={zoom === 'fit'}
            onClick={open ? () => editor.setZoom('fit') : undefined}
          />
          <Command
            small
            icon="zoom100"
            label={t('ribbon.zoom100')}
            pressed={zoom === 1}
            onClick={open ? () => editor.setZoom(1) : undefined}
          />
        </Stack>
      </Group>
      <Group label="Show" icon="grid">
        <Stack>
          <Command
            small
            icon="rulers"
            label="Rulers"
            pressed={view.rulers}
            onClick={() => ui.setView({ rulers: !view.rulers })}
          />
          <Command
            small
            icon="grid"
            label="Grid"
            pressed={view.grid}
            onClick={() => ui.setView({ grid: !view.grid })}
          />
        </Stack>
        <Stack>
          <Command
            small
            icon="guide"
            label="Guides"
            pressed={view.guides}
            onClick={() => ui.setView({ guides: !view.guides })}
          />
          <Command
            small
            icon="snap"
            label="Snap"
            pressed={view.snap}
            onClick={() => ui.setView({ snap: !view.snap })}
          />
        </Stack>
      </Group>
      <Group label="Off the Slide" icon="offSlideDim">
        <div
          className="ribbon-row"
          role="radiogroup"
          aria-label="Off the slide"
          data-testid="off-slide"
        >
          {OFF_SLIDE.map((choice) => (
            <button
              key={choice}
              className="ribbon-button"
              role="radio"
              aria-checked={view.offSlide === choice}
              aria-label={OFF_SLIDE_BUTTONS[choice].label}
              title={OFF_SLIDE_BUTTONS[choice].title}
              onClick={() => ui.setView({ offSlide: choice })}
            >
              <Icon name={OFF_SLIDE_BUTTONS[choice].icon} size={20} />
              <span>{OFF_SLIDE_BUTTONS[choice].label}</span>
            </button>
          ))}
        </div>
      </Group>
      <Group label="Panels" icon="panelLeft">
        <Stack>
          {PANELS.map((panel) => (
            <Command
              key={panel}
              small
              {...PANEL_BUTTONS[panel]}
              pressed={!layout[panel].collapsed}
              onClick={() => ui.togglePanel(panel)}
            />
          ))}
        </Stack>
        <Stack>
          <Command small icon="reset" label="Reset Layout" onClick={ui.resetLayout} />
        </Stack>
      </Group>
      <Group label="Theme" icon="light">
        <div className="ribbon-row" role="radiogroup" aria-label="Theme" data-testid="theme">
          {THEMES.map((choice) => (
            <button
              key={choice}
              className="ribbon-button"
              role="radio"
              aria-checked={theme === choice}
              aria-label={THEME_BUTTONS[choice].label}
              title={THEME_BUTTONS[choice].label}
              onClick={() => ui.setTheme(choice)}
            >
              <Icon name={THEME_BUTTONS[choice].icon} size={20} />
              <span>{THEME_BUTTONS[choice].label}</span>
            </button>
          ))}
        </div>
      </Group>
    </>
  );
}

const BASIC_SHAPES: { label: string; geometry: ShapeGeometry }[] = [
  { label: 'Rectangle', geometry: { kind: 'rect' } },
  { label: 'Rounded Rectangle', geometry: { kind: 'roundRect', radius: 16 } },
  { label: 'Ellipse', geometry: { kind: 'ellipse' } },
  { label: 'Triangle', geometry: { kind: 'triangle' } },
  { label: 'Line', geometry: { kind: 'line' } },
  { label: 'Arrow', geometry: { kind: 'arrow' } },
];
const ALL_SHAPES = [
  ...BASIC_SHAPES,
  ...shapePresetNames.map((name) => ({
    label: shapePresetLabel(name),
    geometry: shapePreset(name) as ShapeGeometry,
  })),
];

/** A small picture of a shape, drawn with the same outline code as the stage. */
function ShapePreview({ geometry }: { geometry: ShapeGeometry }) {
  const [width, height] = [26, 18];
  const open = geometry.kind === 'line' || geometry.kind === 'arrow';
  const preview: ShapeGeometry =
    geometry.kind === 'roundRect' ? { kind: 'roundRect', radius: 4 } : geometry;
  return (
    <svg
      className="icon"
      width={width + 2}
      height={height + 2}
      viewBox={`-1 -1 ${width + 2} ${height + 2}`}
      aria-hidden="true"
    >
      {open || preview.kind === 'line' || preview.kind === 'arrow' ? (
        <path
          d={`M0 ${height / 2}H${width}${geometry.kind === 'arrow' ? `M${width - 5} ${height / 2 - 4}L${width} ${height / 2}L${width - 5} ${height / 2 + 4}` : ''}`}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
        />
      ) : (
        <path
          d={closedPath(preview, width, height)}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
}

/** The Shape command: opens a grid of shapes; choosing one puts it on the slide. */
function ShapeGallery() {
  const [place, setPlace] = useState<CSSProperties | null>(null);
  const open = place !== null;
  const container = useRef<HTMLDivElement>(null);
  useDismiss(
    container,
    open,
    () => setPlace(null),
    () => setPlace(popupPlace(container)),
  );

  return (
    <div className="gallery" ref={container}>
      <button
        className="ribbon-button"
        aria-haspopup="true"
        aria-expanded={open}
        onClick={() => setPlace(open ? null : popupPlace(container))}
      >
        <Icon name="shape" size={20} />
        <span>Shape</span>
      </button>
      {place && (
        <div
          className="gallery-panel"
          role="group"
          aria-label="Shapes"
          data-testid="shape-gallery"
          style={place}
        >
          {ALL_SHAPES.map(({ label, geometry }) => (
            <button
              key={label}
              className="gallery-item"
              aria-label={label}
              title={label}
              onClick={() => {
                setPlace(null);
                stage.insertShape(geometry, label);
              }}
            >
              <ShapePreview geometry={geometry} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
