import { courseTotals } from '@vedraopus/model';
import type { CourseLink, LinkType, Project, Slide } from '@vedraopus/model';
import type { RenderContext } from '@vedraopus/render';
import { editor } from '../project-store';
import type { CurrentSlide } from '../project-store';
import { SlideThumbnail } from './SlideThumbnail';
import { seconds } from '../seconds';

/** The link types in words, for the legend, the details and the list (B25). */
export const LINK_WORDS: Record<LinkType | 'unresolved', string> = {
  next: 'Next',
  click: 'On click',
  jump: 'Jump',
  unresolved: 'Unresolved',
};

/** What each link type is, for the legend's tooltips. */
export const LINK_HINTS: Record<LinkType | 'unresolved', string> = {
  next: 'The player’s Next and Previous buttons, and moving on by itself',
  click: 'A trigger that jumps when something is clicked',
  jump: 'Any other trigger that jumps: a timeline, a key, a variable',
  unresolved: 'A jump with nowhere to go, such as Next on the last slide',
};

/** A slide's title, or its number when it has none. */
const named = (slide: Slide | undefined, number: number | undefined) =>
  slide ? slide.title || `Slide ${number ?? ''}` : 'a missing slide';

/** Where each link from or to `slideId` goes, in words. */
function linkRows(
  links: readonly CourseLink[],
  slideId: string,
  side: 'from' | 'to',
  slides: ReadonlyMap<string, Slide>,
  numbers: ReadonlyMap<string, number>,
) {
  const other = side === 'from' ? 'to' : 'from';
  return links
    .filter((link) => link[side] === slideId)
    .map((link) => ({
      key: `${link.from}>${link.to}>${link.type}`,
      id: link[other],
      number: numbers.get(link[other]),
      title: named(slides.get(link[other]), numbers.get(link[other])),
      type: link.type,
    }));
}

/** The chosen slide in detail (N10): a larger picture, counts, layers, links, Open and Preview. */
export function OverviewDetails({
  project,
  current,
  links,
  unresolved,
  numbers,
  context,
}: {
  project: Project;
  current: CurrentSlide | undefined;
  links: readonly CourseLink[];
  unresolved: number;
  numbers: ReadonlyMap<string, number>;
  context: RenderContext;
}) {
  if (!current || current.isMaster) {
    return (
      <aside className="overview-details" aria-label="Slide details" data-testid="overview-details">
        <p className="muted">Choose a slide to see where it leads and what is on it.</p>
      </aside>
    );
  }
  const { slide } = current;
  const slides = new Map(
    project.scenes.flatMap((scene) => scene.slides).map((each) => [each.id, each]),
  );
  const first = project.scenes[0]?.slides[0]?.id === slide.id;
  const one = { ...project, scenes: [{ ...current.scene, slides: [slide] }], banks: [] };
  const totals = courseTotals(one);
  const leadsTo = linkRows(links, slide.id, 'from', slides, numbers);
  const arrivesFrom = linkRows(links, slide.id, 'to', slides, numbers);
  const facts: [string, string][] = [
    ['Objects', String(totals.objects)],
    ['Triggers', String(totals.triggers)],
    ['Layers', String(slide.layers.length + 1)],
    ['Length', seconds(slide.baseLayer.timeline.duration)],
  ];
  const linkList = (rows: ReturnType<typeof linkRows>, none: string) =>
    rows.length === 0 ? (
      <p className="muted">{none}</p>
    ) : (
      <ul className="overview-details-links">
        {rows.map((row) => (
          <li key={row.key}>
            <button className="link-button" onClick={() => editor.selectSlide(row.id)}>
              {row.number}. {row.title}
            </button>
            <span className={`overview-link-type link-${row.type}`}>{LINK_WORDS[row.type]}</span>
          </li>
        ))}
      </ul>
    );
  return (
    <aside className="overview-details" aria-label="Slide details" data-testid="overview-details">
      <SlideThumbnail slide={slide} context={context} className="overview-details-picture" />
      <h2>
        {numbers.get(slide.id)}. {slide.title || 'Untitled slide'}
      </h2>
      {first && <p className="overview-start">Start of the course</p>}
      <dl className="overview-details-facts">
        {facts.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <div className="overview-details-actions">
        <button className="primary" onClick={() => editor.editSlide(slide.id)}>
          Open
        </button>
        <button onClick={() => void editor.preview('from')}>Preview from Here</button>
      </div>
      <h3>Layers</h3>
      <ul className="overview-details-layers">
        {[slide.baseLayer, ...slide.layers].map((layer, index) => (
          <li key={layer.id}>{index === 0 ? 'Base Layer' : layer.name}</li>
        ))}
      </ul>
      <h3>Leads to</h3>
      {linkList(leadsTo, 'Nowhere: the course ends here unless a trigger moves on.')}
      <h3>Arrives from</h3>
      {linkList(arrivesFrom, first ? 'The course starts here.' : 'No slide leads here.')}
      {unresolved > 0 && (
        <p className="overview-details-unresolved">
          {unresolved === 1
            ? '1 jump on this slide goes nowhere.'
            : `${unresolved} jumps on this slide go nowhere.`}
        </p>
      )}
    </aside>
  );
}

/** Every slide as a row (B25): where it is, where it leads and arrives from, its counts. */
export function OverviewList({
  project,
  current,
  links,
  numbers,
}: {
  project: Project;
  current: CurrentSlide | undefined;
  links: readonly CourseLink[];
  numbers: ReadonlyMap<string, number>;
}) {
  const slides = new Map(
    project.scenes.flatMap((scene) => scene.slides).map((each) => [each.id, each]),
  );
  const describe = (rows: ReturnType<typeof linkRows>) =>
    rows.length === 0
      ? '—'
      : rows.map((row) => `${row.number} (${LINK_WORDS[row.type]})`).join(', ');
  return (
    <table className="overview-list" data-testid="overview-list">
      <thead>
        <tr>
          <th scope="col">#</th>
          <th scope="col">Slide</th>
          <th scope="col">Scene</th>
          <th scope="col">Leads to</th>
          <th scope="col">Arrives from</th>
          <th scope="col">Triggers</th>
          <th scope="col">Length</th>
        </tr>
      </thead>
      <tbody>
        {project.scenes.flatMap((scene) =>
          scene.slides.map((slide) => (
            <tr
              key={slide.id}
              data-slide-id={slide.id}
              aria-current={slide.id === current?.slide.id ? 'true' : undefined}
            >
              <td>{numbers.get(slide.id)}</td>
              <th scope="row">
                <button
                  className="link-button"
                  onClick={() => editor.selectSlide(slide.id)}
                  onDoubleClick={() => editor.editSlide(slide.id)}
                >
                  {slide.title || 'Untitled slide'}
                </button>
              </th>
              <td>{scene.title}</td>
              <td>{describe(linkRows(links, slide.id, 'from', slides, numbers))}</td>
              <td>{describe(linkRows(links, slide.id, 'to', slides, numbers))}</td>
              <td>{slide.triggers.length}</td>
              <td>{seconds(slide.baseLayer.timeline.duration)}</td>
            </tr>
          )),
        )}
      </tbody>
    </table>
  );
}

/**
 * The whole course in little (B25): a row of marks per scene, one per slide, the chosen one
 * filled. A mark chosen shows its slide's card and chooses it.
 */
export function OverviewMap({
  project,
  current,
  numbers,
}: {
  project: Project;
  current: CurrentSlide | undefined;
  numbers: ReadonlyMap<string, number>;
}) {
  return (
    <nav className="overview-map" aria-label="Map of the course" data-testid="overview-map">
      {project.scenes.map((scene) => (
        <div key={scene.id} className="overview-map-scene" title={scene.title}>
          {scene.slides.map((slide) => (
            <button
              key={slide.id}
              className="overview-map-slide"
              aria-label={`Slide ${numbers.get(slide.id)}: ${slide.title || 'Untitled'}`}
              aria-current={slide.id === current?.slide.id ? 'true' : undefined}
              onClick={() => {
                editor.selectSlide(slide.id);
                document
                  .querySelector(`[data-card-slide="${slide.id}"]`)
                  ?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
              }}
            />
          ))}
        </div>
      ))}
    </nav>
  );
}
