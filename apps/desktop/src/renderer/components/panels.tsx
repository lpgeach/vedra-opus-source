import type { CSSProperties, ReactNode } from 'react';
import { BOTTOM_TABS, LEFT_TABS } from '../../shared/settings';
import type { PanelName } from '../../shared/settings';
import { assetUrl, editor, slideNumbers } from '../project-store';
import type { CurrentSlide, OpenProject } from '../project-store';
import { stage } from '../stage/actions';
import { ui, useSettings } from '../ui-store';
import { Icon } from './icons';
import type { IconName } from './icons';
import { Tabs } from './Tabs';

const TAB_LABELS = {
  slides: 'Slides',
  media: 'Media',
  timeline: 'Timeline',
  states: 'States',
  notes: 'Notes',
} as const;
const leftTabs = LEFT_TABS.map((id) => ({ id, label: TAB_LABELS[id] }));
const bottomTabs = BOTTOM_TABS.map((id) => ({ id, label: TAB_LABELS[id] }));

/** Chevrons point the way the panel will move. */
const CHEVRONS: Record<PanelName, { collapse: IconName; expand: IconName }> = {
  left: { collapse: 'chevronLeft', expand: 'chevronRight' },
  right: { collapse: 'chevronRight', expand: 'chevronLeft' },
  bottom: { collapse: 'chevronDown', expand: 'chevronUp' },
};

interface PanelProps {
  name: PanelName;
  /** What the panel is called in tooltips and to screen readers. */
  label: string;
  /** Drawn size along the panel's resize axis. */
  size: number;
  children: ReactNode;
}

/**
 * A panel docked to one edge of the workspace. Collapsed, it leaves a thin
 * rail with a button to bring it back.
 */
function Panel({ name, label, size, children }: PanelProps) {
  const { collapsed } = useSettings().layout[name];
  const style: CSSProperties = name === 'bottom' ? { height: size } : { width: size };

  if (collapsed) {
    return (
      <aside className={`rail rail-${name}`} data-testid={`panel-${name}`} aria-label={label}>
        <button
          className="icon-button"
          data-testid={`expand-${name}`}
          aria-label={`Show ${label}`}
          title={`Show ${label}`}
          onClick={() => ui.setCollapsed(name, false)}
        >
          <Icon name={CHEVRONS[name].expand} />
        </button>
        <span className="rail-label">{label}</span>
      </aside>
    );
  }
  return (
    <aside
      className={`panel panel-${name}`}
      data-testid={`panel-${name}`}
      aria-label={label}
      style={style}
    >
      {children}
    </aside>
  );
}

function CollapseButton({ name, label }: { name: PanelName; label: string }) {
  return (
    <button
      className="icon-button"
      data-testid={`collapse-${name}`}
      aria-label={`Hide ${label}`}
      title={`Hide ${label}`}
      onClick={() => ui.setCollapsed(name, true)}
    >
      <Icon name={CHEVRONS[name].collapse} />
    </button>
  );
}

/** Text standing in for a panel whose contents a later version brings. */
function Placeholder({ children }: { children: ReactNode }) {
  return <p className="placeholder">{children}</p>;
}

interface WithProject {
  open: OpenProject;
  current: CurrentSlide | undefined;
  size: number;
}

export function LeftPanel({ open, current, size }: WithProject) {
  const { leftTab } = useSettings().layout;
  const label = 'Slides and media panel';
  return (
    <Panel name="left" label={label} size={size}>
      <header className="panel-header">
        <Tabs label="Left panel" tabs={leftTabs} active={leftTab} onSelect={ui.showLeftTab} />
        <CollapseButton name="left" label={label} />
      </header>
      <div className="panel-body" role="tabpanel" aria-label={TAB_LABELS[leftTab]}>
        {leftTab === 'slides' ? (
          <SlideList open={open} current={current} />
        ) : (
          <MediaList open={open} />
        )}
      </div>
    </Panel>
  );
}

function SlideList({ open, current }: Pick<WithProject, 'open' | 'current'>) {
  const numbers = slideNumbers(open.project);
  return (
    <nav className="slide-list" data-testid="slide-list" aria-label="Scenes and slides">
      {open.project.scenes.map((scene) => (
        <section key={scene.id}>
          <h3 className="scene-title">{scene.title}</h3>
          {scene.slides.length === 0 && <Placeholder>No slides in this scene.</Placeholder>}
          <ol>
            {scene.slides.map((slide) => {
              const selected = slide.id === current?.slide.id;
              return (
                <li key={slide.id}>
                  <button
                    className="slide-item"
                    aria-current={selected ? 'true' : undefined}
                    onClick={() => editor.selectSlide(slide.id)}
                  >
                    <span className="slide-number">{numbers.get(slide.id)}</span>
                    <span className="slide-thumb" aria-hidden="true" />
                    <span className="slide-name">{slide.title}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        </section>
      ))}
    </nav>
  );
}

function MediaList({ open }: Pick<WithProject, 'open'>) {
  const assets = Object.entries(open.project.assets);
  return (
    <>
      {assets.length === 0 && (
        <Placeholder>Nothing imported yet. Use Insert → Import Media.</Placeholder>
      )}
      <ul className="media-list" data-testid="assets">
        {assets.map(([hash, meta]) => (
          <li key={hash}>
            {meta.kind === 'image' ? (
              <img className="media-thumb" src={assetUrl(open.session, hash)} alt="" />
            ) : (
              <span className="media-thumb" aria-hidden="true" />
            )}
            <span className="media-name">
              <span title={meta.fileName}>{meta.fileName}</span>
              <span className="muted">
                {meta.width && meta.height ? `${meta.width}×${meta.height} · ` : ''}
                {formatBytes(meta.byteLength)}
              </span>
            </span>
            {meta.kind === 'image' && (
              <button
                className="media-insert"
                aria-label={`Insert ${meta.fileName}`}
                title="Put this picture on the slide"
                onClick={() => stage.insertImage(hash)}
              >
                Insert
              </button>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function BottomPanel({ current, size }: Omit<WithProject, 'open'>) {
  const { bottomTab } = useSettings().layout;
  const label = 'Timeline, states and notes panel';
  const title = current ? `“${current.slide.title}”` : 'the slide';
  return (
    <Panel name="bottom" label={label} size={size}>
      <header className="panel-header">
        <Tabs
          label="Bottom panel"
          tabs={bottomTabs}
          active={bottomTab}
          onSelect={ui.showBottomTab}
        />
        <CollapseButton name="bottom" label={label} />
      </header>
      <div className="panel-body" role="tabpanel" aria-label={TAB_LABELS[bottomTab]}>
        {bottomTab === 'timeline' && (
          <Placeholder>
            The timeline for {title} will appear here: one row per object, showing when it appears
            and for how long.
          </Placeholder>
        )}
        {bottomTab === 'states' && (
          <Placeholder>
            The states of the selected object will appear here, such as Normal, Hover and Selected.
          </Placeholder>
        )}
        {bottomTab === 'notes' && (
          <Placeholder>Notes for {title} will be written here.</Placeholder>
        )}
      </div>
    </Panel>
  );
}

export function RightPanel({ current, size }: Omit<WithProject, 'open'>) {
  const label = 'Triggers and layers panel';
  const triggers = current?.slide.triggers.length ?? 0;
  return (
    <Panel name="right" label={label} size={size}>
      <section className="panel-section" data-testid="triggers">
        <header className="panel-header">
          <h2 className="panel-title">Triggers</h2>
          <CollapseButton name="right" label={label} />
        </header>
        <div className="panel-body">
          <Placeholder>
            {triggers === 0
              ? 'No triggers on this slide.'
              : `${triggers} trigger${triggers === 1 ? '' : 's'} on this slide.`}{' '}
            Triggers make things happen, such as showing a layer when a button is clicked. They will
            be listed and edited here.
          </Placeholder>
        </div>
      </section>
      <section className="panel-section" data-testid="slide-layers">
        <header className="panel-header">
          <h2 className="panel-title">Slide Layers</h2>
        </header>
        <div className="panel-body">
          <ul className="layer-list">
            {current &&
              [...current.slide.layers]
                .reverse()
                .map((layer) => <li key={layer.id}>{layer.name}</li>)}
            {current && <li className="layer-base">{current.slide.baseLayer.name}</li>}
          </ul>
          <Placeholder>Adding and editing layers will happen here.</Placeholder>
        </div>
      </section>
    </Panel>
  );
}
