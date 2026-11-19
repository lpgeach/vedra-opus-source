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
  // v2 added `placeholder` to text boxes; every existing one is an ordinary text box.
  1: (doc) => {
    const fixObjects = (objects: unknown): void => {
      if (!Array.isArray(objects)) return;
      for (const object of objects) {
        if (!isRecord(object)) continue;
        if (object['type'] === 'text' && isRecord(object['props'])) {
          object['props']['placeholder'] ??= null;
        }
        fixObjects(object['children']);
      }
    };
    const fixLayer = (layer: unknown): void => {
      if (isRecord(layer)) fixObjects(layer['objects']);
    };
    const copy = structuredCloneJson(doc);
    const scenes = Array.isArray(copy['scenes']) ? copy['scenes'] : [];
    for (const scene of scenes) {
      if (!isRecord(scene) || !Array.isArray(scene['slides'])) continue;
      for (const slide of scene['slides']) {
        if (!isRecord(slide)) continue;
        fixLayer(slide['baseLayer']);
        if (Array.isArray(slide['layers'])) slide['layers'].forEach(fixLayer);
      }
    }
    const masters = Array.isArray(copy['masters']) ? copy['masters'] : [];
    for (const master of masters) {
      if (!isRecord(master)) continue;
      fixLayer(master['layer']);
      if (Array.isArray(master['layouts'])) {
        for (const layout of master['layouts']) if (isRecord(layout)) fixLayer(layout['layer']);
      }
    }
    return copy;
  },
  // v4 added how the course reports to an LMS, with the defaults a new project gets.
  // v8 added captions to audio and video objects: none yet on any of them.
  // v14 added more kinds of question and two input objects: nothing to change.
  15: (doc) => doc,
  14: (doc) => {
    // v15: a text entry may take several lines (an essay); every one so far took one.
    const copy = structuredCloneJson(doc);
    eachSavedObject(copy, (object) => {
      const props = object['props'];
      if (object['type'] === 'textEntry' && isRecord(props)) props['multiline'] ??= false;
    });
    return copy;
  },
  13: (doc) => doc,
  12: (doc) => {
    // v13: a slide may be a question; none was.
    const copy = structuredCloneJson(doc);
    for (const scene of Array.isArray(copy['scenes']) ? copy['scenes'] : []) {
      if (!isRecord(scene) || !Array.isArray(scene['slides'])) continue;
      for (const slide of scene['slides']) if (isRecord(slide)) slide['question'] ??= null;
    }
    return copy;
  },
  11: (doc) => {
    // v12: sounds remember the text they were spoken from; none were.
    const copy = structuredCloneJson(doc);
    eachSavedObject(copy, (object) => {
      if (object['type'] === 'audio' && isRecord(object['props'])) {
        object['props']['speech'] ??= null;
      }
    });
    return copy;
  },
  // v11 added zoom regions: nothing to change.
  10: (doc) => doc,
  9: (doc) => {
    // v10: slides and layers get transitions; none had any before.
    const copy = structuredCloneJson(doc);
    const layer = (value: unknown) => {
      if (isRecord(value) && isRecord(value['properties'])) {
        value['properties']['transition'] ??= null;
      }
    };
    for (const scene of Array.isArray(copy['scenes']) ? copy['scenes'] : []) {
      if (!isRecord(scene) || !Array.isArray(scene['slides'])) continue;
      for (const slide of scene['slides']) {
        if (!isRecord(slide)) continue;
        if (isRecord(slide['properties'])) slide['properties']['transition'] ??= null;
        layer(slide['baseLayer']);
        for (const each of Array.isArray(slide['layers']) ? slide['layers'] : []) layer(each);
      }
    }
    for (const master of Array.isArray(copy['masters']) ? copy['masters'] : []) {
      if (!isRecord(master)) continue;
      layer(master['layer']);
      for (const layout of Array.isArray(master['layouts']) ? master['layouts'] : []) {
        if (isRecord(layout)) layer(layout['layer']);
      }
    }
    return copy;
  },
  8: (doc) => {
    // v9: every object gets animations; none had any before.
    const copy = structuredCloneJson(doc);
    eachSavedObject(copy, (object) => {
      object['animations'] ??= { entrance: null, exit: null, motionPaths: [] };
    });
    return copy;
  },
  7: (doc) => {
    const copy = structuredCloneJson(doc);
    const fix = (objects: unknown): void => {
      if (!Array.isArray(objects)) return;
      for (const object of objects) {
        if (!isRecord(object)) continue;
        if (
          (object['type'] === 'audio' || object['type'] === 'video') &&
          isRecord(object['props'])
        ) {
          object['props']['captions'] ??= [];
        }
        fix(object['children']);
      }
    };
    const fixLayer = (layer: unknown) => {
      if (isRecord(layer)) fix(layer['objects']);
    };
    for (const scene of Array.isArray(copy['scenes']) ? copy['scenes'] : []) {
      if (!isRecord(scene) || !Array.isArray(scene['slides'])) continue;
      for (const slide of scene['slides']) {
        if (!isRecord(slide)) continue;
        fixLayer(slide['baseLayer']);
        for (const layer of Array.isArray(slide['layers']) ? slide['layers'] : []) fixLayer(layer);
      }
    }
    for (const master of Array.isArray(copy['masters']) ? copy['masters'] : []) {
      if (!isRecord(master)) continue;
      fixLayer(master['layer']);
      for (const layout of Array.isArray(master['layouts']) ? master['layouts'] : []) {
        if (isRecord(layout)) fixLayer(layout['layer']);
      }
    }
    return copy;
  },
  // v7 added video objects: nothing to change.
  6: (doc) => doc,
  // v6 added audio objects, media actions and the media-completes event: nothing to change.
  5: (doc) => doc,
  // v5 added the remembered publish settings; nothing had been remembered before.
  4: (doc) => ({
    ...doc,
    publish: doc['publish'] ?? {
      target: 'web',
      scorm2004Edition: 4,
      title: '',
      identifier: '',
      version: '1.0',
      description: '',
      zip: false,
    },
  }),
  3: (doc) => ({
    ...doc,
    tracking: doc['tracking'] ?? {
      completion: { kind: 'slidesViewed', count: null },
      reporting: 'completed-incomplete',
      resume: 'prompt',
    },
  }),
  // v3 added the player buttons each slide shows; every existing slide showed both.
  2: (doc) => {
    const copy = structuredCloneJson(doc);
    const scenes = Array.isArray(copy['scenes']) ? copy['scenes'] : [];
    for (const scene of scenes) {
      if (!isRecord(scene) || !Array.isArray(scene['slides'])) continue;
      for (const slide of scene['slides']) {
        if (isRecord(slide) && isRecord(slide['properties'])) {
          slide['properties']['controls'] ??= { previous: true, next: true };
        }
      }
    }
    return copy;
  },
};

/**
 * Call `visit` on every object of a saved document at any depth: on slides
 * and their layers, and on masters and their layouts, inside groups too.
 */
function eachSavedObject(doc: RawDocument, visit: (object: RawDocument) => void): void {
  const walk = (objects: unknown): void => {
    if (!Array.isArray(objects)) return;
    for (const object of objects) {
      if (!isRecord(object)) continue;
      visit(object);
      walk(object['children']);
    }
  };
  const layer = (value: unknown) => {
    if (isRecord(value)) walk(value['objects']);
  };
  for (const scene of Array.isArray(doc['scenes']) ? doc['scenes'] : []) {
    if (!isRecord(scene) || !Array.isArray(scene['slides'])) continue;
    for (const slide of scene['slides']) {
      if (!isRecord(slide)) continue;
      layer(slide['baseLayer']);
      for (const each of Array.isArray(slide['layers']) ? slide['layers'] : []) layer(each);
    }
  }
  for (const master of Array.isArray(doc['masters']) ? doc['masters'] : []) {
    if (!isRecord(master)) continue;
    layer(master['layer']);
    for (const layout of Array.isArray(master['layouts']) ? master['layouts'] : []) {
      if (isRecord(layout)) layer(layout['layer']);
    }
  }
}

function structuredCloneJson(doc: RawDocument): RawDocument {
  return JSON.parse(JSON.stringify(doc)) as RawDocument;
}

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
