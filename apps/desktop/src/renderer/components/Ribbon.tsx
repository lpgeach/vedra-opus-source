import {
  placeholdersMissingFrom,
  shapePreset,
  shapePresetLabel,
  shapePresetNames,
} from '@eloquent/model';
import type { RichText, ShapeGeometry } from '@eloquent/model';
import { closedPath } from '@eloquent/render';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { ReactNode, RefObject } from 'react';
import { PANELS, THEMES } from '../../shared/settings';
import type { PanelName, ThemeChoice } from '../../shared/settings';
import {
  cancelFormatPainter,
  canPickFormat,
  pickFormat,
  useFormatPainter,
} from '../format-painter';
import { currentSlide, editedSlide, editor, getEditorState, useEditor } from '../project-store';
import type { RibbonTab } from '../project-store';
import { forgetWholeText, wholeTextEditor } from '../stage/whole-text';
import type { Editor as TextEditorInstance } from '@tiptap/core';
import { stage } from '../stage/actions';
import { ui, useSettings } from '../ui-store';
import {
  getActiveTextEditor,
  getTextEditorVersion,
  subscribeActiveTextEditor,
} from '../stage/text-editor-state';
import { Icon } from './icons';
import type { IconName } from './icons';
import { Tabs } from './Tabs';

const RIBBON_TABS = [
  { id: 'home', label: 'Home' },
  { id: 'insert', label: 'Insert' },
  { id: 'design', label: 'Design' },
  { id: 'transitions', label: 'Transitions' },
  { id: 'animations', label: 'Animations' },
  { id: 'view', label: 'View' },
] as const satisfies readonly { id: RibbonTab; label: string }[];
const TEXT_TAB = { id: 'text', label: 'Text Format' } as const;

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

/** The tabbed command area under the top bar. */
export function Ribbon() {
  const { ribbonTab, ribbonReturnTab } = useEditor();
  // The Text Format tab exists only while something with text is selected or
  // edited; when that ends, the ribbon goes back to the tab it came from.
  const hasText = currentTextObject() !== null;
  const tab = ribbonTab === 'text' && !hasText ? ribbonReturnTab : ribbonTab;
  const tabs = hasText ? [...RIBBON_TABS, TEXT_TAB] : RIBBON_TABS;
  return (
    <div className="ribbon" data-testid="ribbon">
      <Tabs
        label="Ribbon"
        className="ribbon-tabs"
        tabs={tabs}
        active={tab}
        onSelect={editor.setRibbonTab}
      />
      <div className="ribbon-commands" role="tabpanel" aria-label={tab}>
        {tab === 'home' && <HomeTab />}
        {tab === 'insert' && <InsertTab />}
        {tab === 'design' && <DesignTab />}
        {tab === 'transitions' && <TransitionsTab />}
        {tab === 'animations' && <AnimationsTab />}
        {tab === 'view' && <ViewTab />}
        {tab === 'text' && <TextTab />}
      </div>
    </div>
  );
}

function Group({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="ribbon-group" role="group" aria-label={label}>
      <div className="ribbon-group-items">{children}</div>
      <div className="ribbon-group-label">{label}</div>
    </div>
  );
}

interface CommandProps {
  icon: IconName;
  label: string;
  /** Leave out for a command that is not built yet: it shows disabled. */
  onClick?: () => void;
  onDoubleClick?: () => void;
  /** For on/off commands. */
  pressed?: boolean;
}

function Command({ icon, label, onClick, onDoubleClick, pressed }: CommandProps) {
  return (
    <button
      className="ribbon-button"
      disabled={!onClick}
      title={onClick ? undefined : `${label.replace('…', '')} is not available yet`}
      aria-pressed={pressed}
      onClick={onClick}
      onDoubleClick={onDoubleClick}
    >
      <Icon name={icon} size={20} />
      <span>{label}</span>
    </button>
  );
}

function useActiveTextEditor() {
  // Re-render on every change inside the editor, not only when it opens or closes.
  useSyncExternalStore(subscribeActiveTextEditor, getTextEditorVersion, () => 0);
  return useSyncExternalStore(subscribeActiveTextEditor, getActiveTextEditor, () => null);
}

/** The selected (or edited) object, when it is one that carries text. */
function currentTextObject() {
  const { open, view, selectedSlideId, masterTargetId, editingTextId, selection } =
    getEditorState();
  if (!open) return null;
  const id = editingTextId ?? (selection.length === 1 ? selection[0] : null);
  if (!id) return null;
  const current = editedSlide(open.history.project, view, selectedSlideId, masterTargetId);
  const obj = current?.slide.baseLayer.objects.find((o) => o.id === id);
  if (!obj) return null;
  if (obj.type === 'text' || obj.type === 'button') return obj;
  if (obj.type === 'shape' && obj.props.text) return obj;
  return null;
}

type Chain = ReturnType<TextEditorInstance['chain']>;

/**
 * What the text tools act on: the text being edited on the stage (its current
 * selection), or, when a box is only selected, all of its text.
 */
function useTextTarget() {
  const active = useActiveTextEditor();
  void useEditor();
  const obj = currentTextObject();
  const doc = obj ? (obj.props.text as RichText) : null;
  const ed = active ?? (doc ? wholeTextEditor(doc) : null);
  /**
   * `refocus` puts the caret back in the text afterwards. Fields the author
   * types into pass false, or each keystroke would take focus away from them.
   */
  const apply = (run: (chain: Chain) => Chain, refocus = true) => {
    if (active) {
      run(refocus ? active.chain().focus() : active.chain()).run();
      return;
    }
    const open = getEditorState().open;
    if (!obj || !doc || !open) return;
    const whole = wholeTextEditor(doc);
    run(whole.chain().selectAll()).run();
    open.history.execute('object.update', {
      objectId: obj.id,
      changes: { props: { text: whole.getJSON() } },
    });
    forgetWholeText();
  };
  return { ed, obj, editing: !!active, apply, refocus: () => active?.commands.focus() };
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
  const commit = (input: HTMLInputElement, next: string | null) => {
    committing.current = true;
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
        if (!committing.current) setDraft(null);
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
          onDone();
        } else if (event.key === 'Escape') {
          setDraft(null);
          onDone();
        }
      }}
    />
  );
}

const FONT_SIZES = [10, 12, 14, 16, 18, 20, 24, 28, 32, 36, 48, 60, 72, 96];
const DEFAULT_FONT_SIZE = 18;

/** The contextual Text Format tab: shown while an object with text is selected or edited. */
function TextTab() {
  const { ed, obj, editing, apply, refocus } = useTextTarget();
  if (!ed || !obj) return null;
  const textStyle = ed.getAttributes('textStyle');
  const para = ed.getAttributes('paragraph');
  const fontFamily = (textStyle['fontFamily'] as string) || '';
  const fontSize = String(textStyle['fontSize'] ?? '').replace(/px$/, '');
  const color = (textStyle['color'] as string) || '#000000';
  const align = (para['textAlign'] as string) || 'left';
  const lineHeight = String(para['lineHeight'] ?? '');
  const spaceBefore = String(para['spaceBefore'] ?? '');
  const spaceAfter = String(para['spaceAfter'] ?? '');
  const href = (ed.getAttributes('link')['href'] as string) || '';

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
  const toggle = (label: string, name: string, run: (chain: Chain) => Chain, face: ReactNode) => (
    <button
      className="ribbon-button small"
      aria-label={label}
      title={label}
      aria-pressed={ed.isActive(name)}
      onClick={() => apply(run)}
    >
      {face}
    </button>
  );

  return (
    <>
      <Group label={editing ? 'Font (selected text)' : 'Font (whole box)'}>
        <div className="format-row">
          <select
            className="ribbon-select"
            aria-label="Font"
            value={fontFamily}
            onChange={(e) => {
              const v = e.target.value;
              apply((chain) => (v ? chain.setFontFamily(v) : chain.unsetFontFamily()));
            }}
          >
            <option value="">Default font</option>
            <option value="body">Theme Body</option>
            <option value="heading">Theme Heading</option>
            <option value="Inter">Inter</option>
            <option value="Arial">Arial</option>
            <option value="Georgia">Georgia</option>
            <option value="Times New Roman">Times New Roman</option>
          </select>
          <RibbonField
            label="Font size"
            value={fontSize}
            placeholder={String(DEFAULT_FONT_SIZE)}
            min={6}
            max={400}
            list="ribbon-font-sizes"
            onCommit={(v) => setSize(v === null ? null : Number(v), false)}
            onDone={refocus}
          />
          <datalist id="ribbon-font-sizes">
            {FONT_SIZES.map((size) => (
              <option key={size} value={size} />
            ))}
          </datalist>
          <button
            className="ribbon-button small"
            aria-label="Smaller text"
            title="Smaller text"
            onClick={() => stepSize(-2)}
          >
            A−
          </button>
          <button
            className="ribbon-button small"
            aria-label="Larger text"
            title="Larger text"
            onClick={() => stepSize(2)}
          >
            A+
          </button>
        </div>
        <div className="format-row">
          {toggle('Bold', 'bold', (c) => c.toggleBold(), <b>B</b>)}
          {toggle('Italic', 'italic', (c) => c.toggleItalic(), <i>I</i>)}
          {toggle('Underline', 'underline', (c) => c.toggleUnderline(), <u>U</u>)}
          <input
            className="ribbon-input"
            type="color"
            aria-label="Text colour"
            value={/^#[0-9a-f]{6}$/i.test(color) ? color : '#000000'}
            onChange={(e) => apply((chain) => chain.setColor(e.target.value), false)}
          />
        </div>
      </Group>
      <Group label="Paragraph">
        <div className="format-row">
          <select
            className="ribbon-select"
            aria-label="Align"
            value={align}
            onChange={(e) => apply((chain) => chain.setTextAlign(e.target.value))}
          >
            <option value="left">Left</option>
            <option value="center">Centre</option>
            <option value="right">Right</option>
            <option value="justify">Justify</option>
          </select>
          {toggle('Bulleted list', 'bulletList', (c) => c.toggleBulletList(), '•')}
          {toggle('Numbered list', 'orderedList', (c) => c.toggleOrderedList(), '1.')}
        </div>
        <div className="format-row">
          <label className="ribbon-field">
            Line
            <RibbonField
              label="Line height"
              value={lineHeight}
              placeholder="1.3"
              min={0.5}
              max={4}
              onCommit={(v) =>
                apply((c) => c.updateAttributes('paragraph', { lineHeight: v }), false)
              }
              onDone={refocus}
            />
          </label>
          <label className="ribbon-field">
            Before
            <RibbonField
              label="Space before"
              value={spaceBefore}
              placeholder="0"
              min={0}
              max={200}
              onCommit={(v) =>
                apply(
                  (c) =>
                    c.updateAttributes('paragraph', { spaceBefore: v === null ? null : Number(v) }),
                  false,
                )
              }
              onDone={refocus}
            />
          </label>
          <label className="ribbon-field">
            After
            <RibbonField
              label="Space after"
              value={spaceAfter}
              placeholder="0"
              min={0}
              max={200}
              onCommit={(v) =>
                apply(
                  (c) =>
                    c.updateAttributes('paragraph', { spaceAfter: v === null ? null : Number(v) }),
                  false,
                )
              }
              onDone={refocus}
            />
          </label>
        </div>
      </Group>
      <Group label="Link">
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
          onDone={refocus}
        />
      </Group>
      {obj.type === 'text' && (
        <Group label="Text Box">
          <label className="ribbon-field">
            Autofit
            <select
              className="ribbon-select"
              aria-label="Autofit"
              value={obj.props.autofit}
              onChange={(e) =>
                getEditorState().open?.history.execute('object.update', {
                  objectId: obj.id,
                  changes: { props: { autofit: e.target.value } },
                })
              }
            >
              <option value="none">Fixed</option>
              <option value="shrinkText">Shrink text</option>
              <option value="growShape">Grow shape</option>
            </select>
          </label>
        </Group>
      )}
    </>
  );
}

/** Picks the layout the current slide uses, adding the placeholders it lacks. */
function LayoutGroup() {
  const { open, view, selectedSlideId } = useEditor();
  if (!open || view !== 'slide') return null;
  const current = currentSlide(open.project, selectedSlideId);
  if (!current) return null;
  const layouts = open.project.masters.flatMap((master) =>
    master.layouts.map((layout) => ({ layout, label: `${master.name} › ${layout.name}` })),
  );
  return (
    <Group label="Layout">
      <select
        className="ribbon-select"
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
    </Group>
  );
}

function HomeTab() {
  const painter = useFormatPainter();
  const { selection } = useEditor();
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
  const pick = (lock: boolean) => {
    const found = selectedOne();
    if (found) pickFormat(found, lock);
  };
  return (
    <>
      <Group label="Preview">
        <Command icon="slide" label="This Slide" onClick={() => void editor.preview('slide')} />
        <Command icon="overview" label="This Scene" onClick={() => void editor.preview('scene')} />
        <Command
          icon="overview"
          label="Entire Project"
          onClick={() => void editor.preview('project')}
        />
      </Group>
      <Group label="Slides">
        <Command icon="slidePlus" label="New Slide" onClick={editor.addSlide} />
      </Group>
      <Group label="Clipboard">
        <Command icon="clipboard" label="Paste" />
        <Command icon="cut" label="Cut" />
        <Command icon="copy" label="Copy" />
        <Command
          icon="copy"
          label={painter.armed ? 'Cancel Painter' : 'Format Painter'}
          onClick={
            canPick
              ? () => (painter.armed ? cancelFormatPainter() : pick(false))
              : painter.armed
                ? cancelFormatPainter
                : undefined
          }
          onDoubleClick={canPick ? () => pick(true) : undefined}
          pressed={painter.armed}
        />
      </Group>
      <LayoutGroup />
      <Group label="Arrange">
        <Command icon="group" label="Group" onClick={stage.group} />
        <Command icon="ungroup" label="Ungroup" onClick={stage.ungroup} />
        <Command icon="lock" label="Lock" onClick={stage.lockSelection} />
        <Command icon="unlock" label="Unlock All" onClick={stage.unlockAll} />
        <CommandMenu
          icon="align"
          label="Align"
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
          icon="order"
          label="Order"
          items={[
            { label: 'Bring to Front', onClick: () => stage.reorder('front') },
            { label: 'Bring Forward', onClick: () => stage.reorder('forward') },
            { label: 'Send Backward', onClick: () => stage.reorder('backward') },
            { label: 'Send to Back', onClick: () => stage.reorder('back') },
          ]}
        />
      </Group>
    </>
  );
}

interface MenuItem {
  label: string;
  onClick: () => void;
}

/** A ribbon command that opens a list of related commands. */
function CommandMenu({
  icon,
  label,
  items,
}: {
  icon: IconName;
  label: string;
  items: readonly MenuItem[];
}) {
  const [open, setOpen] = useState(false);
  const container = useRef<HTMLDivElement>(null);
  useDismiss(container, open, () => setOpen(false));

  return (
    <div className="gallery" ref={container}>
      <button
        className="ribbon-button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <Icon name={icon} size={20} />
        <span>{label}</span>
      </button>
      {open && (
        <div
          className="menu-panel"
          role="menu"
          aria-label={label}
          data-testid={`menu-${label.toLowerCase()}`}
        >
          {items.map((item) => (
            <button
              key={item.label}
              role="menuitem"
              className="menu-item"
              onClick={() => {
                setOpen(false);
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

/** Close a popover on a click elsewhere or Escape. */
function useDismiss(container: RefObject<HTMLElement | null>, open: boolean, close: () => void) {
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!container.current?.contains(event.target as Node)) close();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [container, open, close]);
}

function InsertTab() {
  return (
    <>
      <Group label="Slides">
        <Command icon="slidePlus" label="New Slide" onClick={editor.addSlide} />
      </Group>
      <Group label="Media">
        <Command icon="image" label="Picture…" onClick={() => void stage.insertPictureFromFile()} />
        <Command icon="image" label="Import Media…" onClick={() => void editor.importAssets()} />
      </Group>
      <Group label="Objects">
        <Command icon="text" label="Text Box" onClick={stage.insertTextBox} />
        <ShapeGallery />
        <Command icon="button" label="Button" onClick={stage.insertButton} />
      </Group>
    </>
  );
}

function DesignTab() {
  const { open } = useEditor();
  const [showTheme, setShowTheme] = useState(false);
  const [showStage, setShowStage] = useState(false);
  return (
    <>
      <Group label="Theme">
        <Command
          icon="palette"
          label="Colours"
          onClick={open ? () => setShowTheme(true) : undefined}
        />
        <Command icon="fonts" label="Fonts" onClick={open ? () => setShowTheme(true) : undefined} />
      </Group>
      <Group label="Stage">
        <Command
          icon="stageSize"
          label="Stage Size"
          onClick={open ? () => setShowStage(true) : undefined}
        />
      </Group>
      {showTheme && open && <ThemeDialog open={open} onClose={() => setShowTheme(false)} />}
      {showStage && open && <StageSizeDialog open={open} onClose={() => setShowStage(false)} />}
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
  const [heading, setHeading] = useState(theme.fonts.heading);
  const [body, setBody] = useState(theme.fonts.body);
  return (
    <div className="dialog-backdrop" role="presentation">
      <div className="dialog" role="dialog" aria-label="Theme" data-testid="theme-dialog">
        <h2>Theme</h2>
        <h3>Colours</h3>
        <div className="field-grid">
          {(Object.keys(colors) as Array<keyof typeof colors>).map((slot) => (
            <label key={slot} className="field">
              <span>{slot}</span>
              <input
                type="color"
                aria-label={`Theme colour ${slot}`}
                value={colors[slot].slice(0, 7)}
                onChange={(e) => setColors({ ...colors, [slot]: e.target.value })}
              />
            </label>
          ))}
        </div>
        <h3>Fonts</h3>
        <label className="field">
          <span>Heading font</span>
          <input
            aria-label="Theme heading font"
            value={heading}
            onChange={(e) => setHeading(e.target.value)}
          />
        </label>
        <label className="field">
          <span>Body font</span>
          <input
            aria-label="Theme body font"
            value={body}
            onChange={(e) => setBody(e.target.value)}
          />
        </label>
        <div className="dialog-actions">
          <button type="button" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              open.history.execute('project.updateTheme', {
                colors,
                fonts: { heading: heading || 'Inter', body: body || 'Inter' },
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

function StageSizeDialog({
  open,
  onClose,
}: {
  open: NonNullable<ReturnType<typeof getEditorState>['open']>;
  onClose: () => void;
}) {
  const stage = open.history.project.stage;
  const [width, setWidth] = useState(stage.width);
  const [height, setHeight] = useState(stage.height);
  const [mode, setMode] = useState<'keep' | 'scale'>('scale');
  return (
    <div className="dialog-backdrop" role="presentation">
      <div className="dialog" role="dialog" aria-label="Stage size" data-testid="stage-size-dialog">
        <h2>Stage size</h2>
        <label className="field">
          <span>Width</span>
          <input
            type="number"
            min={1}
            aria-label="Stage width"
            value={width}
            onChange={(e) => setWidth(Number(e.target.value) || 1)}
          />
        </label>
        <label className="field">
          <span>Height</span>
          <input
            type="number"
            min={1}
            aria-label="Stage height"
            value={height}
            onChange={(e) => setHeight(Number(e.target.value) || 1)}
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
            onClick={() => {
              open.history.execute('project.setStageSize', {
                width: Math.max(1, Math.round(width)),
                height: Math.max(1, Math.round(height)),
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

function TransitionsTab() {
  return (
    <Group label="Transition to This Slide">
      <Command icon="transition" label="Transition" />
    </Group>
  );
}

function AnimationsTab() {
  return (
    <Group label="Animation">
      <Command icon="entrance" label="Entrance" />
      <Command icon="exit" label="Exit" />
      <Command icon="motionPath" label="Motion Path" />
    </Group>
  );
}

function ViewTab() {
  const { layout, theme, view } = useSettings();
  return (
    <>
      <Group label="Show">
        <Command
          icon="rulers"
          label="Rulers"
          pressed={view.rulers}
          onClick={() => ui.setView({ rulers: !view.rulers })}
        />
        <Command
          icon="grid"
          label="Grid"
          pressed={view.grid}
          onClick={() => ui.setView({ grid: !view.grid })}
        />
        <Command
          icon="guide"
          label="Guides"
          pressed={view.guides}
          onClick={() => ui.setView({ guides: !view.guides })}
        />
        <Command
          icon="snap"
          label="Snap"
          pressed={view.snap}
          onClick={() => ui.setView({ snap: !view.snap })}
        />
      </Group>
      <Group label="Panels">
        {PANELS.map((panel) => (
          <Command
            key={panel}
            {...PANEL_BUTTONS[panel]}
            pressed={!layout[panel].collapsed}
            onClick={() => ui.togglePanel(panel)}
          />
        ))}
        <Command icon="reset" label="Reset Layout" onClick={ui.resetLayout} />
      </Group>
      <Group label="Theme">
        <div className="segmented" role="radiogroup" aria-label="Theme" data-testid="theme">
          {THEMES.map((choice) => (
            <button
              key={choice}
              role="radio"
              aria-checked={theme === choice}
              onClick={() => ui.setTheme(choice)}
            >
              <Icon name={THEME_BUTTONS[choice].icon} />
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
  const [open, setOpen] = useState(false);
  const container = useRef<HTMLDivElement>(null);
  useDismiss(container, open, () => setOpen(false));

  return (
    <div className="gallery" ref={container}>
      <button
        className="ribbon-button"
        aria-haspopup="true"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <Icon name="shape" size={20} />
        <span>Shape</span>
      </button>
      {open && (
        <div className="gallery-panel" role="group" aria-label="Shapes" data-testid="shape-gallery">
          {ALL_SHAPES.map(({ label, geometry }) => (
            <button
              key={label}
              className="gallery-item"
              aria-label={label}
              title={label}
              onClick={() => {
                setOpen(false);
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
