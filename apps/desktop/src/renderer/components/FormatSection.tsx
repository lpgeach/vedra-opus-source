import { createContext, useContext, useId, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';

/**
 * A section of the Object panel (B19): a title that folds the section away, and, folded, a line
 * saying what is set ("Position and size · 64, 180 · 300 × 60"). Which sections are folded is
 * remembered on this computer. A section hides itself when "Find a setting" names nothing in it.
 */

/** What "Find a setting" holds, lower case; empty shows everything. */
export const SettingFilter = createContext('');

/** The objects being formatted: their summaries are read again whenever these change. */
export const FormatSubject = createContext<unknown>(null);

const STORE_KEY = 'vedraopus.format.folded';
function readFolded(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(STORE_KEY) ?? '[]') as string[]);
  } catch {
    return new Set();
  }
}
const folded = readFolded();
function remember(title: string, isFolded: boolean): void {
  if (isFolded) folded.add(title);
  else folded.delete(title);
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify([...folded]));
  } catch {
    // Not remembered on this computer; the panel still works.
  }
}

/** A section's fields as one line: each field's name and value, the ticked boxes' names. */
export function summariseFields(body: HTMLElement): string {
  const parts: string[] = [];
  for (const field of body.querySelectorAll<HTMLElement>('label.field, .field-check')) {
    const name = field.querySelector(':scope > span')?.textContent?.trim() ?? '';
    const control = field.querySelector<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>(
      'input, select, textarea',
    );
    if (!control) continue;
    if (control instanceof HTMLInputElement && control.type === 'checkbox') {
      if (control.checked) parts.push(field.textContent?.trim() ?? '');
      continue;
    }
    if (control instanceof HTMLInputElement && control.type === 'color') continue;
    const value =
      control instanceof HTMLSelectElement
        ? (control.selectedOptions[0]?.textContent ?? '')
        : control instanceof HTMLInputElement && control.type === 'range'
          ? `${Math.round(Number(control.value) * (Number(control.max) <= 1 ? 100 : 1))}${Number(control.max) <= 1 ? '%' : ''}`
          : control.value;
    if (value.trim() === '') continue;
    parts.push(name ? `${name} ${value.trim()}` : value.trim());
  }
  const line = parts.join(' · ');
  return line.length > 90 ? `${line.slice(0, 89)}…` : line;
}

export function FormatSection({
  title,
  summary,
  testId,
  children,
}: {
  title: string;
  /** What is set, for the folded line; made from the fields when not given. */
  summary?: string;
  testId?: string;
  children: ReactNode;
}) {
  const filter = useContext(SettingFilter);
  const subject = useContext(FormatSubject);
  const body = useRef<HTMLDivElement>(null);
  const [isFolded, setFolded] = useState(() => folded.has(title));
  const [made, setMade] = useState('');
  const [words, setWords] = useState('');
  // Read the fields after each render: the folded line, and what "Find a setting" searches.
  useLayoutEffect(() => {
    const element = body.current;
    if (!element) return;
    if (summary === undefined) setMade(summariseFields(element));
    const labels = [...element.querySelectorAll('[aria-label]')]
      .map((each) => each.getAttribute('aria-label'))
      .join(' ');
    setWords(`${title} ${element.textContent ?? ''} ${labels}`.toLowerCase());
  }, [summary, title, subject, isFolded]);
  const matches = filter === '' || words.includes(filter);
  // While searching, every match is open.
  const shown = filter !== '' || !isFolded;
  const line = summary ?? made;
  const summaryId = useId();
  return (
    <section className="format-section" data-testid={testId} hidden={!matches}>
      <h3 className="format-section-head">
        <button
          type="button"
          aria-expanded={shown}
          // Its name is the title and "section", apart from commands of the same name (Insert →
          // Button); the folded line is its description.
          aria-label={`${title} section`}
          aria-describedby={!shown && line ? summaryId : undefined}
          onClick={() => {
            remember(title, !isFolded);
            setFolded(!isFolded);
          }}
        >
          <span className="format-section-title">{title}</span>
          {!shown && line && (
            <span id={summaryId} className="format-section-summary">
              {line}
            </span>
          )}
        </button>
      </h3>
      <div ref={body} className="format-section-body" hidden={!shown}>
        {children}
      </div>
    </section>
  );
}
