import type { CSSProperties } from 'react';
import { editor, slideNumbers } from '../project-store';
import type { CurrentSlide, OpenProject } from '../project-store';

/**
 * The whole project at a glance: each scene with its slides as cards. Click a
 * card to select it; double-click, or press Enter on it, to open the slide.
 * Thumbnails, reordering and the rest of slide management arrive in P2.6.
 */
export function Overview({
  open,
  current,
}: {
  open: OpenProject;
  current: CurrentSlide | undefined;
}) {
  const { stage, theme, scenes } = open.project;
  const card = {
    aspectRatio: `${stage.width} / ${stage.height}`,
    background: theme.colors.background,
  } as CSSProperties;
  const numbers = slideNumbers(open.project);

  return (
    <main className="overview" data-testid="overview" aria-label="Overview">
      {scenes.map((scene, sceneIndex) => (
        <section key={scene.id} className="overview-scene" aria-label={scene.title}>
          <h2 className="overview-scene-title">
            <span className="muted">Scene {sceneIndex + 1}</span> {scene.title}
          </h2>
          {scene.slides.length === 0 && <p className="placeholder">No slides in this scene.</p>}
          <ol className="overview-slides">
            {scene.slides.map((slide) => {
              return (
                <li key={slide.id}>
                  <button
                    className="overview-card"
                    aria-current={slide.id === current?.slide.id ? 'true' : undefined}
                    title="Double-click to open"
                    onClick={() => editor.selectSlide(slide.id)}
                    onDoubleClick={() => editor.editSlide(slide.id)}
                    onKeyDown={(event) => {
                      if (event.key !== 'Enter') return;
                      event.preventDefault();
                      editor.editSlide(slide.id);
                    }}
                  >
                    <span className="overview-card-preview" style={card} aria-hidden="true" />
                    <span className="overview-card-caption">
                      <span className="slide-number">{numbers.get(slide.id)}</span>
                      <span className="slide-name">{slide.title}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </section>
      ))}
    </main>
  );
}
