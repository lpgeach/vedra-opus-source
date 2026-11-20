import { serializeProject } from '@vedraopus/model';
import type { AssetMeta, Project } from '@vedraopus/model';

export type PublishData = Uint8Array | string;

export interface WebPublishOptions {
  /** Shown as the page and course title. Default: the project's title. */
  title?: string;
  /** The built player (packages/player/dist). */
  player: { js: string; css: string };
  /** The bytes of an asset the project lists. */
  readAsset(hash: string, meta: AssetMeta): Promise<Uint8Array>;
  /** Store one output file. `path` is relative, uses `/`, and never leaves the output folder. */
  write(path: string, data: PublishData): Promise<void>;
  /** Called after each file is written. */
  onProgress?(done: number, total: number): void;
  /** Stop between files when aborted. */
  signal?: { readonly aborted: boolean };
  /** The LMS standard the course reports to; leave out for a plain web course. */
  lms?: LmsTarget;
  /** What the course is about: the page's description, and the package's where it has one. */
  description?: string;
}

/** SCORM 2004 editions: the 2nd keeps less suspend data and its manifest differs. */
export type Scorm2004Edition = 2 | 3 | 4;

/** What a published course reports to, as `startCourse` in the player takes it. */
export type LmsTarget =
  | { standard: 'scorm12' }
  | { standard: 'scorm2004'; edition: Scorm2004Edition }
  | { standard: 'xapi'; activityId: string }
  | { standard: 'cmi5'; activityId: string };

/** A string as a script literal that cannot end the script element it sits in. */
const scriptString = (text: string) =>
  JSON.stringify(text)
    .replace(/</g, '\\u003c')
    .replace(new RegExp('\\u2028', 'g'), '\\u2028')
    .replace(new RegExp('\\u2029', 'g'), '\\u2029');

/** The `startCourse` options that connect the course to its LMS. */
function connectOptions(lms: LmsTarget | undefined): string {
  switch (lms?.standard) {
    case undefined:
      return '';
    case 'scorm12':
      return `lms: 'scorm12',\n  `;
    case 'scorm2004':
      return `lms: 'scorm2004',\n  edition: ${Number(lms.edition)},\n  `;
    case 'xapi':
    case 'cmi5':
      return `lms: '${lms.standard}',\n  activityId: ${scriptString(lms.activityId)},\n  `;
  }
}

export interface WebPublishReport {
  /** Every path written, in order. */
  files: string[];
}

export class PublishCancelled extends Error {
  constructor() {
    super('Publishing was cancelled');
    this.name = 'PublishCancelled';
  }
}

const HASH = /^[0-9a-f]{64}$/;
const EXT = /^[a-z0-9]{1,8}$/;

const escapeHtml = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/**
 * The course data as a script that assigns it to a global, so the course runs
 * from `file://` and inside an LMS without fetching anything. Characters that
 * could end the script early or break older parsers are escaped.
 */
export function courseDataScript(project: Project): string {
  const json = serializeProject(project)
    .replace(/</g, '\\u003c')
    .replace(new RegExp('\\u2028', 'g'), '\\u2028')
    .replace(new RegExp('\\u2029', 'g'), '\\u2029');
  return `window.VEDRAOPUS_COURSE = ${json};\n`;
}

/** The page that loads the player and the data and starts the course. */
export function indexHtml(title: string, lms?: LmsTarget, description = ''): string {
  const connect = connectOptions(lms);
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
${description.trim() ? `<meta name="description" content="${escapeHtml(description.trim())}">\n` : ''}<link rel="stylesheet" href="player/player.css">
<style>html,body{margin:0;height:100%;background:#1c2024}#course{width:100%;height:100%}</style>
</head>
<body>
<div id="course"></div>
<script src="content/data.js"></script>
<script src="player/player.js"></script>
<script>
window.VEDRAOPUS_PLAYER = VedraOpusPlayer.startCourse(document.getElementById('course'), window.VEDRAOPUS_COURSE, {
  ${connect}assetUrl: function (hash, ext) { return 'content/assets/' + hash + '.' + ext; }
});
</script>
</body>
</html>
`;
}

/**
 * Write a self-contained web course: `index.html`, the player, `content/data.js`
 * and `content/assets/<hash>.<ext>`. Opens from `file://` or any web server.
 * Everything is written through `options.write`, so this package knows nothing
 * about disks.
 */
export async function publishWeb(
  project: Project,
  options: WebPublishOptions,
): Promise<WebPublishReport> {
  const title = (options.title ?? project.title).trim() || 'Course';
  const course: Project = { ...project, title };
  const assets = Object.entries(course.assets);
  for (const [hash, meta] of assets) {
    // Names come from the project file, which is untrusted input.
    if (!HASH.test(hash) || !EXT.test(meta.ext)) {
      throw new Error(`The project lists an asset with an unusable name (${hash.slice(0, 12)}…).`);
    }
  }

  const total = 4 + assets.length;
  const files: string[] = [];
  const put = async (path: string, data: PublishData) => {
    if (options.signal?.aborted) throw new PublishCancelled();
    await options.write(path, data);
    files.push(path);
    options.onProgress?.(files.length, total);
  };

  await put('player/player.js', options.player.js);
  await put('player/player.css', options.player.css);
  await put('content/data.js', courseDataScript(course));
  for (const [hash, meta] of assets) {
    if (options.signal?.aborted) throw new PublishCancelled();
    await put(`content/assets/${hash}.${meta.ext}`, await options.readAsset(hash, meta));
  }
  await put('index.html', indexHtml(title, options.lms, options.description));
  return { files };
}
