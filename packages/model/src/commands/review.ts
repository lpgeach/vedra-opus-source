/**
 * Reviewers' comments (docs/briefs/B41b-review-comments.md): brought in from comments files,
 * resolved, reopened and deleted, each one undo step.
 */
import { reviewCommentSchema } from '../schema';
import { CommandError } from './types';
import type { CommandHandlers } from './types';
import { assertValid } from './util';

export const reviewCommands: Pick<
  CommandHandlers,
  'reviewComments.add' | 'reviewComment.setResolved' | 'reviewComment.remove'
> = {
  'reviewComments.add': (draft, { comments }) => {
    const known = new Set(draft.reviewComments.map((each) => each.id));
    for (const comment of comments) {
      assertValid(reviewCommentSchema, comment, 'review comment');
      // A file imported again adds nothing new.
      if (known.has(comment.id)) continue;
      known.add(comment.id);
      draft.reviewComments.push(comment);
    }
  },

  'reviewComment.setResolved': (draft, { commentId, resolved }) => {
    const comment = draft.reviewComments.find((each) => each.id === commentId);
    if (!comment) throw new CommandError(`No review comment "${commentId}"`);
    comment.resolved = resolved;
  },

  'reviewComment.remove': (draft, { commentId }) => {
    const index = draft.reviewComments.findIndex((each) => each.id === commentId);
    if (index < 0) throw new CommandError(`No review comment "${commentId}"`);
    draft.reviewComments.splice(index, 1);
  },
};
