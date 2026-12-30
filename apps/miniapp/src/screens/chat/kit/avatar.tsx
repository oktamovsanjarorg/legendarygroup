import { cx } from './cx.js';

const COLORS = 7;

export const initials = (name: string): string =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => [...w][0] ?? '')
    .join('')
    .toLocaleUpperCase('uz');

const colorOf = (key: string): number =>
  [...key].reduce((sum, c) => (sum * 31 + (c.codePointAt(0) ?? 0)) % 9973, 7) % COLORS;

/** Odam doirasi: ismining bosh harflari, rangi `colorKey` dan (bir odam doim bir xil rangda). */
export function Avatar({
  name,
  size,
  colorKey,
  glyph,
}: {
  name: string;
  size: 38 | 50;
  colorKey?: string;
  /** Odam emas (eʼlonlar): harflar oʻrnida belgi. */
  glyph?: string;
}) {
  return (
    <span
      className={cx(
        'u-av',
        `u-av-${size}`,
        glyph ? 'u-av-c5' : `u-av-c${colorOf(colorKey ?? name)}`,
      )}
      aria-hidden="true"
    >
      {glyph ?? initials(name)}
    </span>
  );
}
