import { accessibilityIssues, courseName } from '@vedraopus/model';
import type { TextObject } from '@vedraopus/model';
import { useMemo } from 'react';
import { editor } from '../project-store';
import type { CurrentSlide, OpenProject } from '../project-store';
import { FormatSection } from './FormatSection';
import { TabOrder } from './TabOrder';

const HEADINGS: [TextObject['props']['heading'], string][] = [
  [null, 'Body text'],
  [1, 'Heading 1'],
  [2, 'Heading 2'],
  [3, 'Heading 3'],
];

/**
 * The slide's accessibility (docs/briefs/B40-slide-accessibility.md), in the right panel's Slide
 * tab: how many of its objects have no alt text (and choosing them), the order Tab reaches
 * things in, and which text boxes are read as headings.
 */
export function SlideAccessibility({
  open,
  current,
}: {
  open: OpenProject;
  current: CurrentSlide;
}) {
  const { slide } = current;
  const project = open.project;
  // The course's own check, for this slide: the same rules, so the two always agree.
  const missing = useMemo(
    () =>
      accessibilityIssues(project).filter(
        (issue) => issue.slideId === slide.id && issue.kind === 'altText' && issue.objectId,
      ),
    [project, slide.id],
  );
  const topLevel = new Set(slide.baseLayer.objects.map((object) => object.id));
  const choosable = missing.map((issue) => issue.objectId!).filter((id) => topLevel.has(id));
  const texts = slide.baseLayer.objects.filter(
    (object): object is TextObject => object.type === 'text',
  );
  const summary =
    missing.length === 0
      ? `Alt text · all set · ${texts.filter((each) => each.props.heading !== null).length} headings`
      : `${missing.length} missing alt text`;
  return (
    <FormatSection title="Accessibility" summary={summary} testId="slide-accessibility">
      <div className="slide-a11y-alt" data-testid="missing-alt-text">
        {missing.length === 0 ? (
          <span className="muted">Every object that needs alt text has it.</span>
        ) : (
          <>
            <span>
              {missing.length} {missing.length === 1 ? 'object has' : 'objects have'} no alt text.
            </span>
            {choosable.length > 0 && (
              <button
                onClick={() => {
                  editor.showRightScope('object');
                  editor.select(choosable);
                }}
              >
                Show
              </button>
            )}
          </>
        )}
      </div>
      <TabOrder
        slide={slide}
        set={(focusOrder) =>
          open.history.execute('slide.setProperties', {
            slideId: slide.id,
            properties: { focusOrder },
          })
        }
      />
      {texts.length > 0 && (
        <fieldset className="slide-a11y-headings" data-testid="slide-headings">
          <legend>Headings</legend>
          {texts.map((text) => (
            <label className="field" key={text.id}>
              <span title={text.name}>{courseName(text)}</span>
              <select
                aria-label={`Read ${text.name} as`}
                value={text.props.heading ?? ''}
                onChange={(event) =>
                  open.history.execute('object.update', {
                    objectId: text.id,
                    changes: {
                      props: {
                        heading:
                          event.target.value === ''
                            ? null
                            : (Number(event.target.value) as 1 | 2 | 3),
                      },
                    },
                  })
                }
              >
                {HEADINGS.map(([level, label]) => (
                  <option key={label} value={level ?? ''}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </fieldset>
      )}
    </FormatSection>
  );
}
