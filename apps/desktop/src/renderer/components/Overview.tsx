import { createRenderContext } from '@eloquent/render';
import { useMemo, useState } from 'react';
import { assetUrl, editor, slideNumbers } from '../project-store';
import type { CurrentSlide, OpenProject } from '../project-store';
import { overview } from '../overview-actions';
import { SlideThumbnail } from './SlideThumbnail';

/** What is being renamed in place: a slide or a scene. */
type Renaming = { kind: 'slide' | 'scene'; id: string } | null;

function RenameField({
  initial,
  label,
  onDone,
}: {
  initial: string;
  label: string;
  onDone: (title: string | null) => void;
}) {
  return (
    <input
      className="overview-rename"
      aria-label={label}
      defaultValue={initial}
      autoFocus
      onFocus={(event) => event.currentTarget.select()}
      onClick={(event) => event.stopPropagation()}
      onDoubleClick={(event) => event.stopPropagation()}
      onKeyDown={(event) => {
        event.stopPropagation();
        if (event.key === 'Enter') onDone(event.currentTarget.value);
        else if (event.key === 'Escape') onDone(null);
      }}
      onBlur={(event) => onDone(event.currentTarget.value)}
    />
  );
}

/**
 * The whole project at a glance: each scene with its slides as cards. Click a
 * card to select it; double-click, or press Enter on it, to open the slide.
 * Slides and scenes can be added, renamed, duplicated, deleted and dragged;
 * the first scene is where the course starts.
 */
export function Overview({
  open,
  current,
}: {
  open: OpenProject;
  current: CurrentSlide | undefined;
}) {
  const { stage, theme, assets, scenes } = open.project;
  const numbers = slideNumbers(open.project);
  const [renaming, setRenaming] = useState<Renaming>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<string | null>(null);
  const context = useMemo(
    () =>
      createRenderContext(
        { theme, stage, assets, masters: open.project.masters },
        { assetUrl: (hash) => assetUrl(open.session, hash), idPrefix: 'thumb-' },
      ),
    [theme, stage, assets, open.project.masters, open.session],
  );

  const finishRename = (kind: 'slide' | 'scene', id: string, title: string | null) => {
    setRenaming(null);
    if (title === null) return;
    if (kind === 'slide') overview.renameSlide(id, title);
    else overview.renameScene(id, title);
  };

  const drop = (sceneId: string, index?: number) => {
    if (dragging) overview.moveSlide(dragging, sceneId, index);
    setDragging(null);
    setDropTarget(null);
  };

  return (
    <main className="overview" data-testid="overview" aria-label="Overview">
      <div className="overview-toolbar">
        <button
          className="ribbon-button small"
          onClick={() => overview.addSlide(current?.scene.id ?? scenes[0]!.id)}
        >
          Add slide
        </button>
        <button
          className="ribbon-button small"
          onClick={() => overview.addScene(current?.scene.id)}
        >
          Add scene
        </button>
      </div>
      {scenes.map((scene, sceneIndex) => (
        <section
          key={scene.id}
          className="overview-scene"
          aria-label={scene.title}
          data-scene-id={scene.id}
          data-drop-target={dropTarget === `scene:${scene.id}` ? 'true' : undefined}
          onDragOver={(event) => {
            if (!dragging) return;
            event.preventDefault();
            setDropTarget(`scene:${scene.id}`);
          }}
          onDrop={(event) => {
            event.preventDefault();
            drop(scene.id);
          }}
        >
          <header className="overview-scene-header">
            <h2 className="overview-scene-title">
              <span className="muted">Scene {sceneIndex + 1}</span>
              {sceneIndex === 0 && <span className="overview-start">Start</span>}
              {renaming?.kind === 'scene' && renaming.id === scene.id ? (
                <RenameField
                  initial={scene.title}
                  label="Scene name"
                  onDone={(title) => finishRename('scene', scene.id, title)}
                />
              ) : (
                scene.title
              )}
            </h2>
            <div className="overview-actions" role="toolbar" aria-label={`${scene.title} actions`}>
              <button onClick={() => setRenaming({ kind: 'scene', id: scene.id })}>
                Rename scene
              </button>
              <button onClick={() => overview.duplicateScene(scene.id)}>Duplicate scene</button>
              <button disabled={sceneIndex === 0} onClick={() => overview.moveScene(scene.id, 0)}>
                Set as starting scene
              </button>
              <button
                disabled={sceneIndex === 0}
                onClick={() => overview.moveScene(scene.id, sceneIndex - 1)}
              >
                Move scene earlier
              </button>
              <button
                disabled={sceneIndex === scenes.length - 1}
                onClick={() => overview.moveScene(scene.id, sceneIndex + 1)}
              >
                Move scene later
              </button>
              <button disabled={scenes.length < 2} onClick={() => overview.deleteScene(scene.id)}>
                Delete scene
              </button>
            </div>
          </header>
          {scene.slides.length === 0 && <p className="placeholder">No slides in this scene.</p>}
          <ol className="overview-slides">
            {scene.slides.map((slide, slideIndex) => {
              const selected = slide.id === current?.slide.id;
              return (
                <li
                  key={slide.id}
                  data-slide-id={slide.id}
                  data-drop-before={dropTarget === `slide:${slide.id}` ? 'true' : undefined}
                  draggable
                  onDragStart={(event) => {
                    event.dataTransfer.effectAllowed = 'move';
                    setDragging(slide.id);
                  }}
                  onDragEnd={() => {
                    setDragging(null);
                    setDropTarget(null);
                  }}
                  onDragOver={(event) => {
                    if (!dragging) return;
                    event.preventDefault();
                    event.stopPropagation();
                    setDropTarget(`slide:${slide.id}`);
                  }}
                  onDrop={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    drop(scene.id, slideIndex);
                  }}
                >
                  <div
                    className="overview-card"
                    role="button"
                    tabIndex={0}
                    aria-current={selected ? 'true' : undefined}
                    aria-label={slide.title}
                    title="Double-click to open"
                    onClick={() => editor.selectSlide(slide.id)}
                    onDoubleClick={() => editor.editSlide(slide.id)}
                    onKeyDown={(event) => {
                      if (event.target !== event.currentTarget) return;
                      if (event.key === 'Enter') {
                        event.preventDefault();
                        editor.editSlide(slide.id);
                      } else if (event.key === 'F2') {
                        setRenaming({ kind: 'slide', id: slide.id });
                      }
                    }}
                  >
                    <SlideThumbnail
                      slide={slide}
                      context={context}
                      className="overview-card-preview"
                    />
                    <span className="overview-card-caption">
                      <span className="slide-number">{numbers.get(slide.id)}</span>
                      {renaming?.kind === 'slide' && renaming.id === slide.id ? (
                        <RenameField
                          initial={slide.title}
                          label="Slide name"
                          onDone={(title) => finishRename('slide', slide.id, title)}
                        />
                      ) : (
                        <span className="slide-name">{slide.title}</span>
                      )}
                    </span>
                  </div>
                  {selected && (
                    <div className="overview-actions" role="toolbar" aria-label="Slide actions">
                      <button onClick={() => setRenaming({ kind: 'slide', id: slide.id })}>
                        Rename
                      </button>
                      <button onClick={() => overview.duplicateSlide(slide.id)}>Duplicate</button>
                      <button onClick={() => overview.deleteSlide(slide.id)}>Delete</button>
                    </div>
                  )}
                </li>
              );
            })}
            <li className="overview-add">
              <button onClick={() => overview.addSlide(scene.id)}>
                Add slide to {scene.title}
              </button>
            </li>
          </ol>
        </section>
      ))}
    </main>
  );
}
