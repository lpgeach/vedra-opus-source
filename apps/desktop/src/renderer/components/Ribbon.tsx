import { shapePreset, shapePresetLabel, shapePresetNames } from '@eloquent/model';
import type { ShapeGeometry } from '@eloquent/model';
import { closedPath } from '@eloquent/render';
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { PANELS, THEMES } from '../../shared/settings';
import type { PanelName, ThemeChoice } from '../../shared/settings';
import { editor } from '../project-store';
import { stage } from '../stage/actions';
import { ui, useSettings } from '../ui-store';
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
  /** For on/off commands. */
  pressed?: boolean;
}

function Command({ icon, label, onClick, pressed }: CommandProps) {
  return (
    <button
      className="ribbon-button"
      disabled={!onClick}
      title={onClick ? undefined : `${label.replace('…', '')} is not available yet`}
      aria-pressed={pressed}
      onClick={onClick}
    >
      <Icon name={icon} size={20} />
      <span>{label}</span>
    </button>
  );
}

function HomeTab() {
  return (
    <>
      <Group label="Slides">
        <Command icon="slidePlus" label="New Slide" onClick={editor.addSlide} />
      </Group>
      <Group label="Clipboard">
        <Command icon="clipboard" label="Paste" />
        <Command icon="cut" label="Cut" />
        <Command icon="copy" label="Copy" />
      </Group>
      <Group label="Arrange">
        <Command icon="align" label="Align" />
        <Command icon="order" label="Order" />
      </Group>
    </>
  );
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
  return (
    <>
      <Group label="Theme">
        <Command icon="palette" label="Colours" />
        <Command icon="fonts" label="Fonts" />
      </Group>
      <Group label="Stage">
        <Command icon="stageSize" label="Stage Size" />
      </Group>
    </>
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
  const { layout, theme } = useSettings();
  return (
    <>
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

  // Close on a click anywhere else, or Escape.
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!container.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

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
