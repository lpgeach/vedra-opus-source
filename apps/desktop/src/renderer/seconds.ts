/**
 * A length in seconds as the editor shows it: to a tenth at most, without a trailing ".0"
 * ("35.2 s", "5 s"). Lengths made from a sound's measured length carry long tails
 * (34.643117999999994) that are no use to read.
 */
export function seconds(value: number): string {
  const tenths = Math.round(value * 10) / 10;
  return `${Number.isInteger(tenths) ? tenths : tenths.toFixed(1)} s`;
}
