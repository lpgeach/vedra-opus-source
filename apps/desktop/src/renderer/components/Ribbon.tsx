import { useState } from 'react';
import type { ReactNode } from 'react';
import { PANELS, THEMES } from '../../shared/settings';
import type { PanelName, ThemeChoice } from '../../shared/settings';
import { editor } from '../project-store';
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
        <Command icon="image" label="Import Media…" onClick={() => void editor.importAssets()} />
      </Group>
      <Group label="Objects">
        <Command icon="text" label="Text Box" />
        <Command icon="shape" label="Shape" />
        <Command icon="button" label="Button" />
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
