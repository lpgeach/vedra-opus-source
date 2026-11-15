import { assetHashSchema, assetMetaSchema } from '../schema';
import { CommandError } from './types';
import type { CommandHandlers } from './types';
import { assertValid } from './util';

export const projectCommands: Pick<
  CommandHandlers,
  'project.rename' | 'project.setStageSize' | 'asset.add'
> = {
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

  'asset.add': (draft, { hash, meta }) => {
    assertValid(assetHashSchema, hash, 'asset hash');
    assertValid(assetMetaSchema, meta, 'asset metadata');
    // Content-addressed: the same hash is the same file, so keep the first record.
    if (hash in draft.assets) return;
    draft.assets[hash] = meta;
  },
};
