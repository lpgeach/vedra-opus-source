import { ProjectValidationError } from './errors';
import { FORMAT_VERSION } from './schema';

type RawDocument = Record<string, unknown>;

/**
 * migrations[n] upgrades a document from format version n to n + 1. Entries
 * are never edited or removed once released; they receive untyped data because
 * the old shapes no longer exist as types.
 */
const migrations: Record<number, (doc: RawDocument) => RawDocument> = {
  // v0 was the pre-release shape, which kept the stage size as two top-level fields.
  0: (doc) => {
    const { slideWidth, slideHeight, ...rest } = doc;
    return { ...rest, stage: { width: slideWidth, height: slideHeight } };
  },
};

function isRecord(value: unknown): value is RawDocument {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Upgrade a parsed project.json of any known version to the current format.
 * The result is still unvalidated; pass it to the schema next.
 */
export function migrateToCurrent(raw: unknown): unknown {
  if (!isRecord(raw)) {
    throw new ProjectValidationError([{ path: '', message: 'project must be an object' }]);
  }
  const version = raw['formatVersion'];
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 0) {
    throw new ProjectValidationError([
      { path: 'formatVersion', message: 'missing or invalid format version' },
    ]);
  }
  if (version > FORMAT_VERSION) {
    throw new ProjectValidationError([
      {
        path: 'formatVersion',
        message: `this project was saved by a newer version of Eloquent (format ${version}; this version reads up to ${FORMAT_VERSION})`,
      },
    ]);
  }

  let doc = raw;
  for (let from = version; from < FORMAT_VERSION; from++) {
    const migrate = migrations[from];
    if (!migrate) throw new Error(`No migration registered from format version ${from}`);
    doc = { ...migrate(doc), formatVersion: from + 1 };
  }
  return doc;
}
