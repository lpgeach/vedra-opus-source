import type { ReactNode } from 'react';

/**
 * What an empty panel shows (B35): what belongs here and what to do next, with a button for it
 * when one action is the obvious next step.
 */
export function EmptyState({
  children,
  action,
}: {
  children: ReactNode;
  action?: { label: string; onClick: () => void };
}) {
  return (
    <div className="placeholder empty-state" data-testid="empty-state">
      <p>{children}</p>
      {action && (
        <button type="button" onClick={action.onClick}>
          {action.label}
        </button>
      )}
    </div>
  );
}
