import {
  Children,
  cloneElement,
  createContext,
  isValidElement,
  useContext,
  useRef,
  useState,
} from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { Icon } from './icons';
import type { IconName } from './icons';
import { popupPlace, useDismiss } from './popover';

/** Pieces every ribbon tab is built from. */

/**
 * How each group fits the window (B17), by label: tight (its small commands show only their
 * icons) or folded into a drop-down. The ribbon measures itself and decides (`useFolding`).
 */
export interface GroupFit {
  tight: ReadonlySet<string>;
  folded: ReadonlySet<string>;
}
export const FoldedGroups = createContext<GroupFit>({ tight: new Set(), folded: new Set() });

export function Group({
  label,
  icon = 'chevronDown',
  children,
}: {
  label: string;
  /** Shown on the group's button when it is folded. */
  icon?: IconName;
  children: ReactNode;
}) {
  const fit = useContext(FoldedGroups);
  const folded = fit.folded.has(label);
  const tight = fit.tight.has(label);
  return (
    <div
      className={`ribbon-group${folded ? ' ribbon-group-folded' : ''}${tight ? ' ribbon-group-tight' : ''}`}
      role="group"
      aria-label={label}
    >
      {folded ? (
        <FoldedGroup label={label} icon={icon}>
          {children}
        </FoldedGroup>
      ) : (
        <div className="ribbon-group-items">{children}</div>
      )}
      <div className="ribbon-group-label">{label}</div>
    </div>
  );
}

/** A group folded to one button, its commands in a panel under it. */
function FoldedGroup({
  label,
  icon,
  children,
}: {
  label: string;
  icon: IconName;
  children: ReactNode;
}) {
  const [place, setPlace] = useState<CSSProperties | null>(null);
  const container = useRef<HTMLDivElement>(null);
  const open = place !== null;
  useDismiss(container, open, () => setPlace(null));
  return (
    <div className="gallery ribbon-group-items" ref={container}>
      <button
        className="ribbon-button"
        aria-haspopup="true"
        aria-expanded={open}
        onClick={() => setPlace(open ? null : popupPlace(container))}
      >
        <Icon name={icon} size={20} />
        <span>
          {label} <Icon name="chevronDown" size={10} />
        </span>
      </button>
      {place && (
        <div
          className="menu-panel ribbon-group-panel"
          role="group"
          aria-label={label}
          style={place}
          // A command used closes the panel; a menu's own button keeps it open.
          onClick={(event) => {
            const button = (event.target as Element).closest('button, [role="menuitem"]');
            if (button && !button.hasAttribute('aria-haspopup')) setPlace(null);
          }}
        >
          {children}
        </div>
      )}
    </div>
  );
}

/**
 * Small commands, two to a column (B49, Luke 2026-11-29: "no more than two lines"). One left
 * over, with nothing under it, is drawn large, its name under its icon: any command made with
 * `small` can be.
 */
export function Stack({ children }: { children: ReactNode }) {
  const items = Children.toArray(children);
  const alone = items.length % 2 === 1 ? items[items.length - 1] : undefined;
  const enlarge =
    isValidElement<{ small?: boolean }>(alone) && alone.props.small === true ? alone : undefined;
  const paired = enlarge ? items.slice(0, -1) : items;
  return (
    <>
      {paired.length > 0 && <div className="ribbon-stack">{paired}</div>}
      {enlarge && cloneElement(enlarge, { small: false })}
    </>
  );
}

/**
 * The name a ribbon command shows (B49, Luke 2026-11-29: no text that looks cut off): without
 * its trailing "…", which read as text cut short. The full name stays the button's own.
 */
export function shownName(label: string) {
  return label.endsWith('…') ? label.slice(0, -1) : label;
}

export interface CommandProps {
  icon: IconName;
  label: string;
  /** A shorter name to show, when the full one is long ("Find" for Find and Replace…). */
  short?: string;
  /** Leave out for a command that is not built yet: it shows disabled. */
  onClick?: () => void;
  onDoubleClick?: () => void;
  /** For on/off commands. */
  pressed?: boolean;
  /** Small: a row with a small icon, to stack in a `Stack` (B17). Large by default. */
  small?: boolean;
  /** Shown on hover, when the label is not enough. */
  title?: string;
}

export function Command({
  icon,
  label,
  onClick,
  onDoubleClick,
  pressed,
  small,
  short,
  title,
}: CommandProps) {
  return (
    <button
      className={small ? 'ribbon-button compact' : 'ribbon-button'}
      disabled={!onClick}
      // Its full name, which a tight group's small command keeps when only its icon shows.
      aria-label={label}
      title={
        onClick
          ? (title ?? (small || short ? label : undefined))
          : `${label.replace('…', '')} is not available yet`
      }
      aria-pressed={pressed}
      onClick={onClick}
      onDoubleClick={onDoubleClick}
    >
      <Icon name={icon} size={small ? 16 : 20} />
      <span>{short ?? shownName(label)}</span>
    </button>
  );
}
