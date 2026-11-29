import { describe, expect, it } from 'vitest';
import {
  createEmptyProject,
  createHistory,
  migrateToCurrent,
  parseProject,
  reviewFileSchema,
} from './index';
import type { ReviewComment } from './index';

/** Reviewers' comments (docs/briefs/B41b-review-comments.md). */

const comment = (id: string, slide: string, text = 'Typo in the title'): ReviewComment => ({
  id,
  slide,
  slideTitle: 'Welcome',
  author: 'A reviewer',
  text,
  at: '2026-11-29T12:00:00.000Z',
  time: 1.5,
  resolved: false,
});

describe('review comments', () => {
  it('are added once each, however often a file is imported, as one undo step', () => {
    const project = createEmptyProject();
    const slide = project.scenes[0]!.slides[0]!.id;
    const history = createHistory(project, { validate: true });
    history.execute('reviewComments.add', {
      comments: [comment('c_0001', slide), comment('c_0002', slide)],
    });
    history.execute('reviewComments.add', {
      comments: [comment('c_0002', slide), comment('c_0003', slide)],
    });
    expect(history.project.reviewComments.map((each) => each.id)).toEqual([
      'c_0001',
      'c_0002',
      'c_0003',
    ]);
    history.undo();
    expect(history.project.reviewComments).toHaveLength(2);
  });

  it('are resolved, reopened and deleted, each undoable', () => {
    const project = createEmptyProject();
    const history = createHistory(project, { validate: true });
    history.execute('reviewComments.add', { comments: [comment('c_0001', 'slide_gone')] });
    history.execute('reviewComment.setResolved', { commentId: 'c_0001', resolved: true });
    expect(history.project.reviewComments[0]!.resolved).toBe(true);
    history.undo();
    expect(history.project.reviewComments[0]!.resolved).toBe(false);
    history.execute('reviewComment.remove', { commentId: 'c_0001' });
    expect(history.project.reviewComments).toEqual([]);
    history.undo();
    expect(history.project.reviewComments).toHaveLength(1);
    expect(() => history.execute('reviewComment.remove', { commentId: 'c_nope' })).toThrow();
  });

  it('keep a comment on a slide that no longer exists, so nothing is lost', () => {
    const project = createEmptyProject();
    project.reviewComments.push(comment('c_0001', 'slide_deleted'));
    expect(() => parseProject(JSON.parse(JSON.stringify(project)))).not.toThrow();
  });

  it('refuse a comment too long or with no words', () => {
    const history = createHistory(createEmptyProject());
    expect(() =>
      history.execute('reviewComments.add', { comments: [comment('c_0001', 's', '')] }),
    ).toThrow();
    expect(() =>
      history.execute('reviewComments.add', {
        comments: [comment('c_0002', 's', 'x'.repeat(10_001))],
      }),
    ).toThrow();
  });

  it('come in a file a review copy saves, read with its schema', () => {
    const file = {
      kind: 'vedraopus-review-comments',
      version: 1,
      course: { id: 'project_x', title: 'Course' },
      comments: [{ ...comment('c_0001', 'slide_a'), resolved: undefined }].map(
        ({ resolved: _resolved, ...rest }) => rest,
      ),
    };
    expect(reviewFileSchema.safeParse(file).success).toBe(true);
    expect(reviewFileSchema.safeParse({ ...file, kind: 'something-else' }).success).toBe(false);
  });

  it('an older project gets an empty list (migration 42 to 43)', () => {
    const project = createEmptyProject();
    const old = JSON.parse(JSON.stringify({ ...project, formatVersion: 42 })) as Record<
      string,
      unknown
    >;
    delete old['reviewComments'];
    expect(parseProject(migrateToCurrent(old)).reviewComments).toEqual([]);
  });
});
