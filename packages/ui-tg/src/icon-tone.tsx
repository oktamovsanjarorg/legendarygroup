import type { LucideIcon } from 'lucide-react';

/**
 * Bo'lim ranglari (egasi, 2026-12-15: "har bir bo'lim va tugmaning o'z kuchli xarakteri bo'lsin").
 * Mini App doim yorug' palitrada (theme.ts): fon — rangning 15%i, ikonka — 600 tusi.
 */
export type IconTone = 'blue' | 'green' | 'violet' | 'amber' | 'indigo' | 'slate' | 'teal' | 'rose';

export const ICON_TONES: Record<IconTone, string> = {
  blue: 'bg-sky-500/15 text-sky-600',
  green: 'bg-emerald-500/15 text-emerald-600',
  violet: 'bg-violet-500/15 text-violet-600',
  amber: 'bg-amber-500/15 text-amber-600',
  indigo: 'bg-indigo-500/15 text-indigo-600',
  slate: 'bg-slate-500/15 text-slate-600',
  teal: 'bg-teal-500/15 text-teal-600',
  rose: 'bg-rose-500/15 text-rose-600',
};

/** Rangli kvadrat ichidagi ikonka (iOS sozlamalari kabi) — ro'yxat va menyularda. */
export function ToneIcon({
  icon: Icon,
  tone,
  size = 'md',
}: {
  icon: LucideIcon;
  tone: IconTone;
  size?: 'sm' | 'md';
}) {
  const box = size === 'sm' ? 'size-7 rounded-md' : 'size-9 rounded-lg';
  return (
    <span className={`flex shrink-0 items-center justify-center ${box} ${ICON_TONES[tone]}`}>
      <Icon className={size === 'sm' ? 'size-4' : 'size-5'} aria-hidden />
    </span>
  );
}
