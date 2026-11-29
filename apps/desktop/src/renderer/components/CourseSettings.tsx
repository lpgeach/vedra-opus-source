import { accessibilityIssues, courseTotals, trackingAttention } from '@vedraopus/model';
import { useDeferredValue, useId, useMemo, useState } from 'react';
import type { KeyboardEvent as ReactKeyboardEvent } from 'react';
import { t } from '../../shared/strings';
import { editor, useEditor } from '../project-store';
import type { CourseSection, OpenProject } from '../project-store';
import { Icon } from './icons';
import { PlayerForm } from './PlayerDialog';
import { TARGETS } from './PublishDialog';
import { TrackingForm } from './TrackingDialog';

/** Each section's name, and the words of its settings, which Find a setting looks through. */
const sections = (): readonly { id: CourseSection; title: string; words: string }[] => [
  { id: 'overview', title: t('course.overview'), words: t('course.overview.words') },
  { id: 'tracking', title: t('course.tracking'), words: t('course.tracking.words') },
  { id: 'player', title: t('course.player'), words: t('course.player.words') },
  { id: 'variables', title: t('course.variables'), words: t('course.variables.words') },
  {
    id: 'accessibility',
    title: t('course.accessibility'),
    words: t('course.accessibility.words'),
  },
  { id: 'publishing', title: t('course.publishing'), words: t('course.publishing.words') },
];

/**
 * Course Settings (docs/briefs/B21-course-settings.md): a page in place of the slide, with the
 * course's sections on the left, Find a setting, marks on what needs attention, and the totals.
 */
export function CourseSettings({ open, section }: { open: OpenProject; section: CourseSection }) {
  const { view } = useEditor();
  const [query, setQuery] = useState('');
  const id = useId();
  const project = useDeferredValue(open.project);
  const totals = useMemo(() => courseTotals(project), [project]);
  const tracking = useMemo(() => trackingAttention(project), [project]);
  const problems = useMemo(() => accessibilityIssues(project).length, [project]);
  const attention: Partial<Record<CourseSection, string>> = {
    ...(tracking[0] === 'missingResultSlide'
      ? { tracking: t('course.attention.missingResultSlide') }
      : tracking[0] === 'noCompletingTrigger'
        ? { tracking: t('course.attention.noCompletingTrigger') }
        : {}),
    ...(problems > 0
      ? { accessibility: t('course.attention.accessibility', { count: problems }) }
      : {}),
  };

  const words = query.trim().toLowerCase();
  const shown = sections().filter(
    (each) =>
      words === '' ||
      each.title.toLowerCase().includes(words) ||
      each.words.toLowerCase().includes(words),
  );
  // A search that hides the chosen section shows the first that matches.
  const current = shown.some((each) => each.id === section) ? section : shown[0]?.id;
  const back = () => editor.showCourseSettings(null);
  const onKeyDown = (event: ReactKeyboardEvent<HTMLElement>) => {
    const target = event.target as HTMLElement;
    const typing = target.closest('input, select, textarea') !== null;
    if (event.key === 'Escape' && !typing) back();
  };

  return (
    <main
      className="course-settings"
      aria-label={t('course.title')}
      data-testid="course-settings"
      onKeyDown={onKeyDown}
    >
      <nav className="course-settings-nav" aria-label={t('course.sections')}>
        <button className="course-settings-back" onClick={back} data-testid="course-back">
          <Icon name="chevronLeft" />
          {view === 'overview' ? t('course.backToOverview') : t('course.backToSlides')}
        </button>
        <h2>{t('course.title')}</h2>
        <input
          type="search"
          className="course-settings-find"
          placeholder={t('course.find')}
          aria-label={t('course.find')}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <ul>
          {shown.map((each) => (
            <li key={each.id}>
              <button
                aria-current={each.id === current ? 'page' : undefined}
                aria-describedby={attention[each.id] ? `${id}-${each.id}-mark` : undefined}
                onClick={() => editor.showCourseSettings(each.id)}
              >
                {each.title}
                {attention[each.id] && (
                  // The button's description, not part of its name.
                  <span
                    className="course-settings-mark"
                    aria-hidden="true"
                    id={`${id}-${each.id}-mark`}
                    data-testid={`course-mark-${each.id}`}
                  >
                    <span className="visually-hidden">{t('course.needsAttention')}</span>
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>
        {shown.length === 0 && <p className="muted">{t('course.noMatch')}</p>}
      </nav>
      <section
        className="course-settings-page"
        aria-labelledby={`${id}-heading`}
        data-testid={current ? `course-section-${current}` : undefined}
      >
        {current && (
          <>
            <h3 id={`${id}-heading`}>{sections().find((each) => each.id === current)!.title}</h3>
            {attention[current] && (
              <p className="course-settings-attention" role="status">
                {attention[current]}
              </p>
            )}
            {current === 'overview' && <Overview open={open} totals={totals} />}
            {current === 'tracking' && (
              // Remade after Apply or an undo, so it shows what is saved.
              <TrackingForm key={JSON.stringify(open.project.tracking)} open={open} />
            )}
            {current === 'player' && <PlayerForm />}
            {current === 'variables' && (
              <>
                <p>{t('course.variables.count', { count: totals.variables })}</p>
                <button onClick={() => editor.setVariablesOpen(true)}>
                  {t('course.variables.edit')}
                </button>
              </>
            )}
            {current === 'accessibility' && (
              <>
                <p>
                  {problems === 0
                    ? t('course.accessibility.none')
                    : t('course.accessibility.count', { count: problems })}
                </p>
                <button
                  onClick={() => {
                    editor.setView('slide');
                    editor.showRightTab('check');
                  }}
                >
                  {t('course.accessibility.show')}
                </button>
              </>
            )}
            {current === 'publishing' && (
              <>
                <p>
                  {t('course.publishing.target', {
                    target:
                      TARGETS.find(([value]) => value === open.project.publish.target)?.[1] ??
                      open.project.publish.target,
                  })}
                </p>
                <div className="course-settings-actions">
                  <button className="primary" onClick={() => editor.setPublishOpen(true)}>
                    {t('menu.file.publish')}
                  </button>
                  <button onClick={() => editor.setTranslationOpen(true)}>
                    {t('menu.file.translation')}
                  </button>
                </div>
              </>
            )}
          </>
        )}
      </section>
    </main>
  );
}

/** The course's title and slide size, and its totals (N9). */
function Overview({
  open,
  totals,
}: {
  open: OpenProject;
  totals: ReturnType<typeof courseTotals>;
}) {
  const { project } = open;
  const [title, setTitle] = useState(project.title);
  const [shown, setShown] = useState(project.title);
  // Renamed in the title bar, or by an undo.
  if (shown !== project.title) {
    setShown(project.title);
    setTitle(project.title);
  }
  const commit = () => {
    const next = title.trim();
    if (next && next !== project.title) open.history.execute('project.rename', { title: next });
    else setTitle(project.title);
  };
  const rows: [string, number][] = [
    [t('course.totals.slides'), totals.slides],
    [t('course.totals.objects'), totals.objects],
    [t('course.totals.triggers'), totals.triggers],
    [t('course.totals.variables'), totals.variables],
    [t('course.totals.questions'), totals.questions],
    [t('course.totals.media'), totals.media],
  ];
  return (
    <>
      <label className="field">
        <span>{t('course.overview.courseTitle')}</span>
        <input
          type="text"
          value={title}
          maxLength={200}
          onChange={(event) => setTitle(event.target.value)}
          onBlur={commit}
          onKeyDown={(event) => {
            if (event.key === 'Enter') commit();
          }}
        />
      </label>
      <p>
        {t('course.overview.size', {
          width: project.stage.width,
          height: project.stage.height,
        })}{' '}
        <span className="muted">{t('course.overview.sizeHint')}</span>
      </p>
      <dl className="course-totals" data-testid="course-totals" aria-label={t('course.totals')}>
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}
