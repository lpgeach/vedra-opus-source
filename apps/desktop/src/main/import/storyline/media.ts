/**
 * Which stored file holds each of a course's media items (docs/briefs/B5-storyline-import.md).
 *
 * `story.xml` lists every picture, sound and video by GUID, with its type and
 * size, and the slides, layouts and masters name them by GUID (`assetG` and the
 * like). The files are `story/media/R….ext`, and each part lists the files it uses
 * as relationships. No part says which file is which item, so it is worked out:
 *
 * - an item's file is among the media of every part that uses it, of a fitting type;
 * - a stored original keeps the size the course records for it;
 * - a file settled on one item is no other's.
 *
 * Where a few files still fit, they are the same size and type, in practice copies
 * of one picture, and the first is taken.
 */
import { relationshipsOf } from './package';
import type { StorylinePackage } from './package';

export interface MediaItem {
  g: string;
  kind: 'picture' | 'sound' | 'video';
  /** The course's word for its type: `png`, `jpeg`, `mp3`, `mp4`, … */
  type: string;
  /** The file name the author imported. */
  name: string;
  bytes: number;
}

export interface ResolvedMedia {
  items: Map<string, MediaItem>;
  /** Each used item's stored part, by GUID. */
  files: Map<string, string>;
  /** Items whose file was a guess among same-sized copies. */
  guessed: number;
}

const KINDS: Record<string, MediaItem['kind']> = {
  media: 'picture',
  audio: 'sound',
  video: 'video',
};

/** The file extensions a stored copy of each type can have. */
const FITS: Record<string, string[]> = {
  png: ['png', 'jpg'],
  jpeg: ['jpg', 'jpeg', 'png'],
  jpg: ['jpg', 'jpeg', 'png'],
  gif: ['gif', 'png'],
  bmp: ['bmp', 'png', 'jpg'],
  tiff: ['tiff', 'png', 'jpg'],
  emf: ['emf', 'png'],
  wmf: ['wmf', 'png'],
  svg: ['svg', 'png'],
  mp3: ['mp3'],
  wav: ['wav', 'mp3'],
  mp4: ['mp4', 'mpeg'],
  flv: ['flv', 'mpeg'],
  vtt: ['vtt'],
};
const fits = (type: string, part: string) => {
  const ext = part.slice(part.lastIndexOf('.') + 1).toLowerCase();
  return (FITS[type] ?? [type]).includes(ext);
};

const ATTRIBUTE =
  / ([A-Za-z0-9]+)="([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})"/g;

/** Every media item the course lists, by GUID. */
export function mediaItems(storyXml: string): Map<string, MediaItem> {
  const items = new Map<string, MediaItem>();
  for (const match of storyXml.matchAll(/<(media|audio|video) ([^>]*?)\/?>/g)) {
    const attrs = Object.fromEntries(
      [...match[2]!.matchAll(/([A-Za-z0-9]+)="([^"]*)"/g)].map((each) => [each[1]!, each[2]!]),
    );
    const g = attrs['g'];
    if (!g || items.has(g)) continue;
    items.set(g, {
      g,
      kind: KINDS[match[1]!]!,
      type: (attrs['type'] ?? '').toLowerCase(),
      name: decode(attrs['displayName'] ?? ''),
      bytes: Number(attrs['bytes'] ?? 0),
    });
  }
  return items;
}

const decode = (text: string) =>
  text
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');

/** The parts that place media: slides, layouts and masters. */
const PLACING = /^story\/(slides|slideLayouts|slideMasters)\/[^/]+\.xml$/;

export function resolveMedia(pkg: Pick<StorylinePackage, 'xml' | 'media'>): ResolvedMedia {
  const items = mediaItems(pkg.xml.get('story/story.xml') ?? '');
  const candidates = new Map<string, string[]>();
  for (const [part, text] of pkg.xml) {
    if (!PLACING.test(part)) continue;
    const files = [
      ...new Set(
        relationshipsOf(pkg, part)
          .filter((each) => each.type === 'media' && pkg.media.has(each.target))
          .map((each) => each.target),
      ),
    ];
    const used = new Set<string>();
    for (const match of text.matchAll(ATTRIBUTE)) if (items.has(match[2]!)) used.add(match[2]!);
    for (const g of used) {
      const item = items.get(g)!;
      const fitting = files.filter((file) => fits(item.type, file));
      const before = candidates.get(g);
      candidates.set(g, before ? before.filter((file) => fitting.includes(file)) : fitting);
    }
  }
  // A stored original keeps its recorded size: prefer those where any fit.
  for (const [g, list] of candidates) {
    const exact = list.filter((file) => pkg.media.get(file) === items.get(g)!.bytes);
    if (exact.length > 0) candidates.set(g, exact);
  }
  // A file settled on one item is no other's.
  for (let changed = true; changed;) {
    changed = false;
    const settled = new Map<string, string>();
    for (const [g, list] of candidates) if (list.length === 1) settled.set(list[0]!, g);
    for (const [g, list] of candidates) {
      if (list.length < 2) continue;
      const kept = list.filter((file) => (settled.get(file) ?? g) === g);
      if (kept.length < list.length) {
        candidates.set(g, kept);
        changed = true;
      }
    }
  }
  const files = new Map<string, string>();
  let guessed = 0;
  for (const [g, list] of candidates) {
    if (list.length === 0) continue;
    if (list.length > 1) guessed++;
    files.set(g, list[0]!);
  }
  return { items, files, guessed };
}
