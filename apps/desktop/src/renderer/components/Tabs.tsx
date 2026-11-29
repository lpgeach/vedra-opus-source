import { useId } from 'react';
import type { KeyboardEvent } from 'react';

interface TabsProps<T extends string> {
  /** What the tabs choose between, for screen readers. */
  label: string;
  tabs: readonly {
    id: T;
    label: string;
    /** How many things are on this tab (B36), shown beside its name when more than none. */
    count?: number;
    /** The count in words, for screen readers: "3 triggers on this slide" (B36). */
    countWords?: string;
  }[];
  active: T;
  onSelect: (id: T) => void;
  className?: string;
  /** Tabs in a column (B22): Up and Down move between them. */
  vertical?: boolean;
}

/**
 * A row of tabs (or a column, `vertical`). Left and Right (Up and Down) move between them, as in
 * any desktop tab strip; only the active tab is in the Tab order.
 */
export function Tabs<T extends string>({
  label,
  tabs,
  active,
  onSelect,
  className,
  vertical = false,
}: TabsProps<T>) {
  const id = useId();
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const [forward, back] = vertical ? ['ArrowDown', 'ArrowUp'] : ['ArrowRight', 'ArrowLeft'];
    const step = event.key === forward ? 1 : event.key === back ? -1 : 0;
    if (step === 0) return;
    event.preventDefault();
    const index = tabs.findIndex((tab) => tab.id === active);
    const next = tabs[(index + step + tabs.length) % tabs.length]!;
    onSelect(next.id);
    const buttons = event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]');
    buttons[tabs.indexOf(next)]?.focus();
  };

  return (
    <>
      {/* The counts in words (B36), outside the tabs so they describe them without becoming
          part of their names. */}
      {tabs.some((tab) => tab.countWords) && (
        <span className="visually-hidden">
          {tabs.map(
            (tab) =>
              tab.countWords && (
                <span key={tab.id} id={`${id}-${tab.id}`}>
                  {tab.countWords}
                </span>
              ),
          )}
        </span>
      )}
      <div
        className={`tabs ${className ?? ''}`}
        role="tablist"
        aria-label={label}
        aria-orientation={vertical ? 'vertical' : undefined}
        onKeyDown={onKeyDown}
      >
        {tabs.map((tab) => {
          // The tab keeps its name; the count is its description, in words (B36).
          const described = tab.countWords ? `${id}-${tab.id}` : undefined;
          return (
            <button
              key={tab.id}
              role="tab"
              className="tab"
              aria-selected={tab.id === active}
              aria-describedby={described}
              tabIndex={tab.id === active ? 0 : -1}
              onClick={() => onSelect(tab.id)}
            >
              {tab.label}
              {tab.count !== undefined && tab.count > 0 && (
                <span className="tab-count" aria-hidden="true" data-testid="tab-count">
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </>
  );
}
