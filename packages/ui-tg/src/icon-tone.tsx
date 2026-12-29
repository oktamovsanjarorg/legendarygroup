import type { LucideIcon } from 'lucide-react';

/**
 * Bo'lim ranglari (egasi, 2026-12-15: "har bir bo'lim va tugmaning o'z kuchli xarakteri bo'lsin";
 * 2026-12-29: to'la rangli yumaloq belgi). Oq ikonka bilan kontrast ≥ 3 — testda tekshiriladi.
 */
export type IconTone =
  'blue' | 'green' | 'violet' | 'amber' | 'indigo' | 'slate' | 'teal' | 'rose' | 'red';

export const TONE_COLORS: Record<IconTone, string> = {
  blue: '#3b7df0',
  green: '#1f9d63',
  violet: '#8b5cf6',
  amber: '#cf7d22',
  indigo: '#5b62e6',
  slate: '#64748b',
  teal: '#149a98',
  rose: '#e0567a',
  red: '#d9525b',
};

const SIZES = {
  sm: { box: 'size-7', icon: 'size-4' },
  md: { box: 'size-[34px] min-[366px]:size-[38px]', icon: 'size-[18px]' },
  lg: { box: 'size-[38px] min-[366px]:size-[42px]', icon: 'size-[21px]' },
} as const;

/** Rangli doira ichida qisqa yozuv: guruh belgisi («9A», «B1»). Nomi yonida toʻliq yoziladi. */
export const ToneMark = ({ text, tone }: { text: string; tone: IconTone }) => (
  <span
    aria-hidden
    className={`flex shrink-0 items-center justify-center rounded-full text-base font-semibold text-white ${SIZES.lg.box}`}
    style={{ backgroundColor: TONE_COLORS[tone] }}
  >
    {text}
  </span>
);

/** To'la rangli yumaloq ikonka — ro'yxat, menyu va kataklarda. */
export function ToneIcon({
  icon: Icon,
  tone,
  size = 'lg',
}: {
  icon: LucideIcon;
  tone: IconTone;
  size?: keyof typeof SIZES;
}) {
  const s = SIZES[size];
  return (
    <span
      className={`flex shrink-0 items-center justify-center rounded-full text-white ${s.box}`}
      style={{ backgroundColor: TONE_COLORS[tone] }}
    >
      <Icon className={s.icon} aria-hidden />
    </span>
  );
}
