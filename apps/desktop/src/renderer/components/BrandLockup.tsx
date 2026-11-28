import mark from '../../../../../brand/vedra-opus-mark-dark.svg';

/**
 * The Vedra Opus logo set left to right (B45, Luke 2026-11-28): the VO mark, then the name,
 * "Vedra" bold and "Opus" regular in Outfit, as in the full logo. The mark is a mask in the
 * theme's text colour, so one file serves both themes; the name is real text, so it reads as
 * "Vedra Opus" and the mark is left out for screen readers.
 */
export function BrandLockup({ size }: { size: 'large' | 'medium' }) {
  return (
    <span className={`brand-lockup brand-lockup-${size}`} data-testid="brand-lockup">
      <span
        className="brand-mark"
        data-testid="brand-mark"
        aria-hidden="true"
        style={{ maskImage: `url("${mark}")` }}
      />
      <span className="brand-name">
        <span className="brand-name-first">Vedra</span> Opus
      </span>
    </span>
  );
}

/** The mark alone, for the title bar (B45). */
export function BrandMark() {
  return (
    <span
      className="title-bar-mark"
      role="img"
      aria-label="Vedra Opus"
      data-testid="title-bar-mark"
      style={{ maskImage: `url("${mark}")` }}
    />
  );
}
