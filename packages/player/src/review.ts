/**
 * A review copy's comment tools (docs/briefs/B41b-review-comments.md): a Comment button over the
 * course; a panel to write a comment on the slide showing, listing that slide's comments; and
 * Save Comments, which downloads them as a file for the reviewer to send back. Comments are kept
 * in this browser until then. Nothing is sent anywhere.
 */
import type { Engine } from '@vedraopus/engine';
import type { Project, ReviewFile } from '@vedraopus/model';

type FileComment = ReviewFile['comments'][number];

export interface ReviewTools {
  destroy(): void;
}

/** A comment id: random, so comments from two reviewers never clash. */
function newId(window: Window): string {
  const bytes = window.crypto.getRandomValues(new Uint8Array(10));
  return `c_${[...bytes].map((byte) => byte.toString(36).padStart(2, '0')).join('')}`;
}

/** The comments kept in this browser, or none when it keeps nothing (a private window). */
function load(window: Window, key: string): FileComment[] {
  try {
    const raw = window.localStorage.getItem(key);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? (parsed as FileComment[]) : [];
  } catch {
    return [];
  }
}

function keep(window: Window, key: string, comments: readonly FileComment[]): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(comments));
  } catch {
    // Not kept (a private window): the reviewer can still save them as a file.
  }
}

export function mountReview(
  container: HTMLElement,
  project: Project,
  engine: () => Engine | null | undefined,
): ReviewTools {
  const document = container.ownerDocument;
  const window = document.defaultView!;
  const key = `vedraopus-review:${project.id}`;
  const nameKey = 'vedraopus-review:name';
  let comments = load(window, key);
  const titles = new Map(
    [...project.scenes, ...project.banks].flatMap((scene) =>
      scene.slides.map((slide) => [slide.id, slide.title] as const),
    ),
  );

  const element = (tag: string, className: string, text?: string) => {
    const made = document.createElement(tag);
    made.className = className;
    if (text !== undefined) made.textContent = text;
    return made;
  };

  const root = element('div', 'vo-review');
  root.dataset['testid'] = 'review-tools';
  const toggle = element('button', 'vo-review-toggle', 'Comment') as HTMLButtonElement;
  toggle.type = 'button';
  toggle.setAttribute('aria-expanded', 'false');
  const panel = element('section', 'vo-review-panel');
  panel.setAttribute('aria-label', 'Review comments');
  panel.hidden = true;
  const heading = element('h2', 'vo-review-heading', 'Comments on this slide');
  const list = element('ul', 'vo-review-list');
  const form = document.createElement('form');
  form.className = 'vo-review-form';
  const name = document.createElement('input');
  name.type = 'text';
  name.placeholder = 'Your name';
  name.setAttribute('aria-label', 'Your name');
  name.maxLength = 200;
  try {
    name.value = window.localStorage.getItem(nameKey) ?? '';
  } catch {
    // Not remembered.
  }
  const text = document.createElement('textarea');
  text.placeholder = 'Your comment on this slide';
  text.setAttribute('aria-label', 'Comment');
  text.maxLength = 10_000;
  text.rows = 3;
  const add = element('button', 'vo-review-add', 'Add') as HTMLButtonElement;
  add.type = 'submit';
  form.append(name, text, add);
  const footer = element('div', 'vo-review-footer');
  const count = element('span', 'vo-review-count');
  const save = element('button', 'vo-review-save', 'Save Comments') as HTMLButtonElement;
  save.type = 'button';
  footer.append(count, save);
  panel.append(heading, list, form, footer);
  root.append(toggle, panel);
  container.append(root);

  const current = () => {
    const view = engine()?.getView();
    return { slide: view?.slideId ?? '', time: view?.layers[0]?.playhead ?? 0 };
  };

  const draw = () => {
    const { slide } = current();
    list.replaceChildren(
      ...comments
        .filter((comment) => comment.slide === slide)
        .map((comment) => {
          const item = element('li', 'vo-review-item');
          // Plain text only: a comment is never read as markup.
          item.append(
            element('strong', '', comment.author || 'A reviewer'),
            element('span', 'vo-review-when', ` · ${comment.time.toFixed(1)} s`),
            element('p', '', comment.text),
          );
          return item;
        }),
    );
    count.textContent = `${comments.length} ${comments.length === 1 ? 'comment' : 'comments'} in all`;
    save.disabled = comments.length === 0;
  };

  toggle.addEventListener('click', () => {
    panel.hidden = !panel.hidden;
    toggle.setAttribute('aria-expanded', String(!panel.hidden));
    if (!panel.hidden) {
      draw();
      text.focus();
    }
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const words = text.value.trim();
    if (!words) return;
    const { slide, time } = current();
    const author = name.value.trim();
    try {
      window.localStorage.setItem(nameKey, author);
    } catch {
      // Not remembered.
    }
    comments = [
      ...comments,
      {
        id: newId(window),
        slide,
        slideTitle: titles.get(slide) ?? '',
        author,
        text: words,
        at: new Date().toISOString(),
        time: Math.round(time * 10) / 10,
      },
    ];
    keep(window, key, comments);
    text.value = '';
    draw();
  });

  save.addEventListener('click', () => {
    const file: ReviewFile = {
      kind: 'vedraopus-review-comments',
      version: 1,
      course: { id: project.id, title: project.title },
      comments,
    };
    const blob = new Blob([JSON.stringify(file, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${(project.title || 'Course').replace(/[\\/:*?"<>|]/g, ' ').trim()} comments.json`;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  });

  // Keys pressed while writing are the reviewer's, not the course's.
  panel.addEventListener('keydown', (event) => event.stopPropagation());

  return { destroy: () => root.remove() };
}
