import type { ReviewComment } from '@vedraopus/model';
import { editor } from '../project-store';
import type { CurrentSlide, OpenProject } from '../project-store';
import { EmptyState } from './EmptyState';

/** When a comment was written, as people say it. */
const when = (iso: string) => {
  const date = new Date(iso);
  return Number.isNaN(date.getTime())
    ? ''
    : date.toLocaleString(undefined, {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      });
};

/**
 * The bottom panel's Comments tab (docs/briefs/B41b-review-comments.md): reviewers' comments on
 * the slide showing, then those on slides no longer in the course. Resolve, Reopen and Delete
 * are each one undo step.
 */
export function CommentsPanel({
  open,
  current,
}: {
  open: OpenProject;
  current: CurrentSlide | undefined;
}) {
  const { reviewComments } = open.project;
  const slides = new Set(
    [...open.project.scenes, ...open.project.banks].flatMap((scene) =>
      scene.slides.map((slide) => slide.id),
    ),
  );
  const here = reviewComments.filter((comment) => comment.slide === current?.slide.id);
  const orphans = reviewComments.filter((comment) => !slides.has(comment.slide));
  const item = (comment: ReviewComment, showSlide: boolean) => (
    <li
      key={comment.id}
      className="comment-item"
      data-testid="review-comment"
      data-resolved={comment.resolved ? 'true' : undefined}
    >
      <div className="comment-head">
        <strong>{comment.author || 'A reviewer'}</strong>
        <span className="muted">
          {showSlide ? ` · ${comment.slideTitle || 'A deleted slide'}` : ''} · {when(comment.at)} ·
          at {comment.time.toFixed(1)} s
        </span>
        {comment.resolved && <span className="comment-resolved">Resolved</span>}
      </div>
      <p className="comment-text">{comment.text}</p>
      <div className="comment-actions">
        <button
          onClick={() =>
            open.history.execute('reviewComment.setResolved', {
              commentId: comment.id,
              resolved: !comment.resolved,
            })
          }
        >
          {comment.resolved ? 'Reopen' : 'Resolve'}
        </button>
        <button
          onClick={() => open.history.execute('reviewComment.remove', { commentId: comment.id })}
        >
          Delete
        </button>
      </div>
    </li>
  );
  if (reviewComments.length === 0) {
    return (
      <EmptyState
        action={{
          label: 'Import Review Comments…',
          onClick: () => void editor.importReviewComments(),
        }}
      >
        No review comments. Publish a review copy for reviewers; the comments they save come in
        here.
      </EmptyState>
    );
  }
  return (
    <div className="comments-panel" data-testid="comments-panel">
      {here.length === 0 ? (
        <p className="muted">No comments on this slide.</p>
      ) : (
        <ul className="comment-list">{here.map((comment) => item(comment, false))}</ul>
      )}
      {orphans.length > 0 && (
        <section aria-label="Slides no longer in the course">
          <h3 className="comment-section">Slides no longer in the course</h3>
          <ul className="comment-list">{orphans.map((comment) => item(comment, true))}</ul>
        </section>
      )}
    </div>
  );
}
