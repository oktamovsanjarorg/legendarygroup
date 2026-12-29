import type { ReactNode } from 'react';
import { type IconTone, TONE_COLORS } from './icon-tone.js';

/** Ketma-ket chiziqlar ranglari: qatorlar bir-biridan ajraladi. */
const ORDER: readonly IconTone[] = ['blue', 'violet', 'teal', 'amber', 'rose', 'green', 'indigo'];
export const barTone = (index: number): IconTone => ORDER[index % ORDER.length] ?? 'blue';

/** Chiziqli qator: nomi, oʻngda soni, ostida ulush chizigʻi va qisqa izoh (`Section` ichida). */
export function BarRow({
  title,
  value,
  percent,
  tone = 'blue',
  note,
}: {
  title: string;
  value: ReactNode;
  /** Chiziq to'lishi, 0…100 (eng katta qator — 100). */
  percent: number;
  tone?: IconTone;
  note?: ReactNode;
}) {
  return (
    <li className="flex flex-col gap-1.5 px-3.5 py-2.5">
      <span className="flex items-baseline justify-between gap-3 text-[15.5px] text-text">
        <span className="min-w-0 font-semibold break-words">{title}</span>
        <span className="shrink-0 font-bold tabular-nums">{value}</span>
      </span>
      <span aria-hidden className="h-2 overflow-hidden rounded-full bg-surface-alt">
        <span
          className="block h-full rounded-full"
          style={{
            width: `${Math.min(100, Math.max(0, percent))}%`,
            backgroundColor: TONE_COLORS[tone],
          }}
        />
      </span>
      {note && <span className="text-[13.5px] font-semibold text-success">{note}</span>}
    </li>
  );
}
