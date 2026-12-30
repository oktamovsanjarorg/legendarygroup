import type { ReactNode } from 'react';
import { type IconTone, TONE_COLORS } from './icon-tone.js';

/** Ketma-ket chiziqlar ranglari: qatorlar bir-biridan ajraladi. */
const ORDER: readonly IconTone[] = ['blue', 'violet', 'teal', 'amber', 'rose', 'green', 'indigo'];
export const barTone = (index: number): IconTone => ORDER[index % ORDER.length] ?? 'blue';

/** Ulush chizigʻi: `percent` 0…100; qiymat yonida matn bilan ham yoziladi. */
export const Bar = ({ percent, tone }: { percent: number; tone: IconTone }) => (
  <span aria-hidden className="block h-2 overflow-hidden rounded-full bg-surface-alt">
    <span
      className="block h-full rounded-full"
      style={{
        width: `${Math.min(100, Math.max(0, percent))}%`,
        backgroundColor: TONE_COLORS[tone],
      }}
    />
  </span>
);

/** Chiziqli qator: nomi, oʻngda soni, ostida ulush chizigʻi va qisqa izoh (`Section` ichida). */
export function BarRow({
  title,
  value,
  percent,
  tone = 'blue',
  note,
  hint,
  alert,
  onClick,
}: {
  title: string;
  value: ReactNode;
  /** Chiziq to'lishi, 0…100 (eng katta qator — 100). */
  percent: number;
  tone?: IconTone | undefined;
  note?: ReactNode;
  /** Oddiy (kulrang) izoh: «javobsiz 10%». */
  hint?: ReactNode;
  /** Oʻngda, izoh yonida: eʼtibor kerakligi («Eʼtibor: 3»). */
  alert?: ReactNode;
  /** Bor boʻlsa — butun qator bosiladi. */
  onClick?: (() => void) | undefined;
}) {
  const body = (
    <>
      <span className="flex items-baseline justify-between gap-3 text-[15.5px] text-text">
        <span className="min-w-0 font-semibold break-words">{title}</span>
        <span className="shrink-0 font-bold tabular-nums">{value}</span>
      </span>
      <Bar percent={percent} tone={tone} />
      {note && <span className="text-[13.5px] font-semibold text-success">{note}</span>}
      {(hint || alert) && (
        <span className="flex flex-wrap items-baseline justify-between gap-x-3 text-[13.5px] text-text-muted">
          <span>{hint}</span>
          {alert && <span className="font-semibold text-danger">{alert}</span>}
        </span>
      )}
    </>
  );
  const cls = 'flex w-full flex-col gap-1.5 px-3.5 py-2.5 text-left';
  return (
    <li>
      {onClick ? (
        <button
          type="button"
          onClick={onClick}
          className={`${cls} transition-colors hover:bg-surface active:bg-surface`}
        >
          {body}
        </button>
      ) : (
        <div className={cls}>{body}</div>
      )}
    </li>
  );
}
