/**
 * A ▾ beside a field the author can type into, opening every choice for it (B52).
 *
 * A field's own suggestion list (`<datalist>`) shows only the choices that match what is in the
 * field, so after choosing 28 the font size offered only 28 (a tester's report). This lists them
 * all, whatever the field holds, in the same menu as the ribbon's others.
 */
import { useState } from 'react';
import { MenuPanel } from './MenuPanel';

export function ChoicesButton({
  label,
  testId,
  choices,
  onChoose,
  disabled,
}: {
  /** What the button and its menu are called, such as "All sizes". */
  label: string;
  testId: string;
  choices: readonly string[];
  onChoose: (choice: string) => void;
  disabled?: boolean;
}) {
  const [at, setAt] = useState<{ x: number; y: number } | null>(null);
  return (
    <>
      <button
        type="button"
        className="choices-button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={at !== null}
        disabled={disabled}
        // Not taking focus keeps the text being edited, and its selection, as they are.
        onMouseDown={(event) => event.preventDefault()}
        onClick={(event) => {
          if (at) {
            setAt(null);
            return;
          }
          const box = event.currentTarget.getBoundingClientRect();
          setAt({ x: Math.round(box.left), y: Math.round(box.bottom + 2) });
        }}
      >
        ▾
      </button>
      {at && (
        <MenuPanel
          at={at}
          label={label}
          testId={testId}
          entries={choices.map((choice) => ({
            label: choice,
            onChoose: () => onChoose(choice),
          }))}
          onClose={() => setAt(null)}
        />
      )}
    </>
  );
}
