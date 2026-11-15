import { CommandError } from './types';
import type { CommandHandlers } from './types';

export const projectCommands: Pick<CommandHandlers, 'project.rename' | 'project.setStageSize'> = {
  'project.rename': (draft, { title }) => {
    draft.title = title;
  },

  'project.setStageSize': (draft, { width, height }) => {
    for (const value of [width, height]) {
      if (!Number.isInteger(value) || value < 1) {
        throw new CommandError(
          `Stage size must be whole numbers of at least 1, got ${width}×${height}`,
        );
      }
    }
    draft.stage.width = width;
    draft.stage.height = height;
  },
};
