import {
  placeholdersMissingFrom,
  shapePreset,
  shapePresetLabel,
  shapePresetNames,
} from '@eloquent/model';
import type { ShapeGeometry } from '@eloquent/model';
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
import { currentSlide, editor, getEditorState, useEditor } from '../project-store';
import { stage } from '../stage/actions';
import { ui, useSettings } from '../ui-store';
import { getActiveTextEditor, subscribeActiveTextEditor } from '../stage/text-editor-state';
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
] as const;
type RibbonTab = (typeof RIBBON_TABS)[number]['id'];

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
  const [tab, setTab] = useState<RibbonTab>('home');
  return (
    <div className="ribbon" data-testid="ribbon">
      <Tabs
        label="Ribbon"
        className="ribbon-tabs"
        tabs={RIBBON_TABS}
        active={tab}
        onSelect={setTab}
      />
      <div className="ribbon-commands" role="tabpanel" aria-label={tab}>
        {tab === 'home' && <HomeTab />}
        {tab === 'insert' && <InsertTab />}
        {tab === 'design' && <DesignTab />}
        {tab === 'transitions' && <TransitionsTab />}
        {tab === 'animations' && <AnimationsTab />}
        {tab === 'view' && <ViewTab />}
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
  return useSyncExternalStore(subscribeActiveTextEditor, getActiveTextEditor, () => null);
}

function currentTextObject() {
  const { open, editingTextId, selection } = getEditorState();
  if (!open) return null;
  const id = editingTextId ?? (selection.length === 1 ? selection[0] : null);
  if (!id) return null;
  const slide = open.history.project.scenes
    .flatMap((s) => s.slides)
    .find((sl) => sl.baseLayer.objects.some((o) => o.id === id));
  if (!slide) return null;
  const obj = slide.baseLayer.objects.find((o) => o.id === id);
  if (!obj) return null;
  if (obj.type === 'text' || obj.type === 'shape' || obj.type === 'button') return obj;
  return null;
}

function TextFormatGroup() {
  const active = useActiveTextEditor();
  void useEditor();
  const obj = currentTextObject();
  if (!active && !obj) return null;
  const canFormat = !!active;
  const ed = active;
  const chain = () => ed?.chain().focus();
  const textStyle = ed?.getAttributes('textStyle') ?? {};
  const para = ed?.getAttributes('paragraph') ?? {};
  const fontFamily = (textStyle['fontFamily'] as string) || '';
  const fontSize = String(textStyle['fontSize'] ?? '').replace(/px$/, '') || '';
  const color = (textStyle['color'] as string) || '#000000';
  const align = (para['textAlign'] as string) || 'left';
  const lineHeight = String(para['lineHeight'] ?? textStyle['lineHeight'] ?? '') || '';
  const spaceBefore = para['spaceBefore'] ?? '';
  const spaceAfter = para['spaceAfter'] ?? '';
  const isTextBox = obj?.type === 'text';
  const autofit = obj?.type === 'text' ? obj.props.autofit : null;
  const applyAutofit = (value: 'none' | 'shrinkText' | 'growShape') => {
    if (!obj || obj.type !== 'text') return;
    const open = getEditorState().open;
    if (!open) return;
    open.history.execute('object.update', {
      objectId: obj.id,
      changes: { props: { autofit: value } },
    });
  };
  const setLink = () => {
    if (!ed) return;
    const prev = (ed.getAttributes('link')['href'] as string) || 'https://';
    const url = window.prompt('Link URL (empty to remove):', prev);
    if (url === null) return;
    if (url.trim() === '') chain()?.unsetLink().run();
    else chain()?.setLink({ href: url.trim() }).run();
  };
  return (
    <Group label="Text">
      <div className="format-row" style={{ maxWidth: 620 }}>
        <select
          className="ribbon-select"
          aria-label="Font"
          disabled={!canFormat}
          value={fontFamily}
          onChange={(e) => {
            const v = e.target.value;
            if (!v) chain()?.unsetFontFamily().run();
            else chain()?.setFontFamily(v).run();
          }}
        >
          <option value="">Font</option>
          <option value="Inter">Inter</option>
          <option value="body">Theme Body</option>
          <option value="heading">Theme Heading</option>
          <option value="Arial">Arial</option>
          <option value="Georgia">Georgia</option>
          <option value="Times New Roman">Times New Roman</option>
        </select>
        <input
          className="ribbon-input"
          type="number"
          min={8}
          max={200}
          aria-label="Font size"
          placeholder="Size"
          disabled={!canFormat}
          value={fontSize}
          onChange={(e) => {
            const v = e.target.value;
            if (!v) chain()?.setMark('textStyle', { fontSize: null }).removeEmptyTextStyle().run();
            else
              chain()
                ?.setMark('textStyle', { fontSize: v + 'px' })
                .run();
          }}
        />
        <button
          className="ribbon-button small"
          aria-label="Bold"
          aria-pressed={ed?.isActive('bold') || false}
          disabled={!canFormat}
          onClick={() => chain()?.toggleBold().run()}
        >
          <b>B</b>
        </button>
        <button
          className="ribbon-button small"
          aria-label="Italic"
          aria-pressed={ed?.isActive('italic') || false}
          disabled={!canFormat}
          onClick={() => chain()?.toggleItalic().run()}
        >
          <i>I</i>
        </button>
        <button
          className="ribbon-button small"
          aria-label="Underline"
          aria-pressed={ed?.isActive('underline') || false}
          disabled={!canFormat}
          onClick={() => chain()?.toggleUnderline().run()}
        >
          <u>U</u>
        </button>
        <input
          className="ribbon-input"
          type="color"
          aria-label="Text colour"
          disabled={!canFormat}
          value={/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(color) ? color : '#000000'}
          onChange={(e) => chain()?.setColor(e.target.value).run()}
        />
        <select
          className="ribbon-select"
          aria-label="Align"
          disabled={!canFormat}
          value={align}
          onChange={(e) => chain()?.setTextAlign(e.target.value).run()}
        >
          <option value="left">Left</option>
          <option value="center">Center</option>
          <option value="right">Right</option>
          <option value="justify">Justify</option>
        </select>
        <button
          className="ribbon-button small"
          aria-label="Bulleted list"
          aria-pressed={ed?.isActive('bulletList') || false}
          disabled={!canFormat}
          onClick={() => chain()?.toggleBulletList().run()}
        >
          •
        </button>
        <button
          className="ribbon-button small"
          aria-label="Numbered list"
          aria-pressed={ed?.isActive('orderedList') || false}
          disabled={!canFormat}
          onClick={() => chain()?.toggleOrderedList().run()}
        >
          1.
        </button>
        <button
          className="ribbon-button small"
          aria-label="Link"
          aria-pressed={ed?.isActive('link') || false}
          disabled={!canFormat}
          onClick={setLink}
        >
          Link
        </button>
        <label className="ribbon-field">
          LH{' '}
          <input
            className="ribbon-input"
            type="number"
            step="0.1"
            min={0.5}
            max={4}
            aria-label="Line height"
            disabled={!canFormat}
            value={lineHeight}
            onChange={(e) =>
              chain()
                ?.updateAttributes('paragraph', { lineHeight: e.target.value || null })
                .run()
            }
          />
        </label>
        <label className="ribbon-field">
          Before{' '}
          <input
            className="ribbon-input"
            type="number"
            min={0}
            max={200}
            aria-label="Space before"
            disabled={!canFormat}
            value={String(spaceBefore)}
            onChange={(e) =>
              chain()
                ?.updateAttributes('paragraph', {
                  spaceBefore: e.target.value === '' ? null : Number(e.target.value),
                })
                .run()
            }
          />
        </label>
        <label className="ribbon-field">
          After{' '}
          <input
            className="ribbon-input"
            type="number"
            min={0}
            max={200}
            aria-label="Space after"
            disabled={!canFormat}
            value={String(spaceAfter)}
            onChange={(e) =>
              chain()
                ?.updateAttributes('paragraph', {
                  spaceAfter: e.target.value === '' ? null : Number(e.target.value),
                })
                .run()
            }
          />
        </label>
        {isTextBox && (
          <label className="ribbon-field">
            Autofit
            <select
              className="ribbon-select"
              aria-label="Autofit"
              value={autofit || 'none'}
              onChange={(e) => applyAutofit(e.target.value as 'none' | 'shrinkText' | 'growShape')}
            >
              <option value="none">Fixed</option>
              <option value="shrinkText">Shrink text</option>
              <option value="growShape">Grow shape</option>
            </select>
          </label>
        )}
      </div>
    </Group>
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
      <TextFormatGroup />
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
