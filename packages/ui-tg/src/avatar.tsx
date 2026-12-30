/** Odam doirasi ranglari: bezak (ism yonida yoziladi), shuning uchun holat rangi emas. */
const COLORS = ['#e17076', '#6cbd54', '#5b9fd6', '#a695e7', '#e674a5', '#55b9bb', '#f29b62'];

const initials = (name: string): string =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => [...w][0] ?? '')
    .join('')
    .toLocaleUpperCase('uz');

const colorOf = (key: string): string => {
  const sum = [...key].reduce((n, c) => (n * 31 + (c.codePointAt(0) ?? 0)) % 9973, 7);
  return COLORS[sum % COLORS.length] ?? '#5b9fd6';
};

const SIZES = {
  sm: 'size-9 text-sm',
  md: 'size-11 text-base',
  lg: 'size-[72px] text-[26px]',
} as const;

/**
 * Odam doirasi: ismning bosh harflari, rangi ismdan (yoki `colorKey` dan) — bir odam hamma sahifada
 * bir xil rangda. Ekran o'quvchisi o'tkazib yuboradi: ism yonida yozilgan.
 */
export function Avatar({
  name,
  size = 'md',
  colorKey,
  text,
  muted = false,
}: {
  name: string;
  /** Bosh harflar oʻrniga (guruhda «9A»). */
  text?: string;
  size?: keyof typeof SIZES;
  colorKey?: string;
  /** Kulrang: hisobga kirmaydigan odam (saqlanmaydigan qator). */
  muted?: boolean;
}) {
  return (
    <span
      aria-hidden
      className={`grid shrink-0 place-items-center rounded-full font-semibold text-white ${SIZES[size]}`}
      style={{ backgroundColor: muted ? '#94a3b8' : colorOf(colorKey ?? name) }}
    >
      {text ?? initials(name)}
    </span>
  );
}
