import type { CSSProperties } from 'react';
import type { CurrentSlide, OpenProject } from '../project-store';

/**
 * The centre of Slide View. For now it shows the current slide as a blank
 * frame at the project's stage proportions, scaled to fit; drawing and editing
 * objects on it arrives with the stage work (P2.2) and renderers (P2.3).
 */
export function Stage({ open, current }: { open: OpenProject; current: CurrentSlide | undefined }) {
  const { stage, theme } = open.project;
  const frame = {
    '--stage-ratio': stage.width / stage.height,
    aspectRatio: `${stage.width} / ${stage.height}`,
    background: theme.colors.background,
    color: theme.colors.text,
  } as CSSProperties;

  return (
    <section className="stage-area" data-testid="stage" aria-label="Stage">
      {current ? (
        <div className="slide-frame" style={frame}>
          <p className="slide-frame-title" data-testid="stage-slide-title">
            {current.slide.title}
          </p>
          <p>
            {stage.width} × {stage.height}
          </p>
          <p>Objects on this slide will be drawn and edited here.</p>
        </div>
      ) : (
        <p className="placeholder">This project has no slides. Use Insert → New Slide.</p>
      )}
    </section>
  );
}
