import { miniappMessages as t } from '@lg/i18n';
import { Check, X } from 'lucide-react';
import type { ReactNode } from 'react';
import type { AttendanceMark } from './attendance-row.js';

/** Davomat belgisi turi; `none` — dars bor, belgi hali yoʻq. */
export type MarkKind = AttendanceMark['kind'] | 'none';

const m = t.attendanceMark;
const LOOKS: Record<MarkKind, { label: string; look: string; sign: ReactNode }> = {
  present: {
    label: t.attendance.present,
    look: 'bg-success',
    sign: <Check className="size-[56%]" strokeWidth={2.6} />,
  },
  absent: {
    label: t.attendance.absent,
    look: 'bg-danger',
    sign: <X className="size-[56%]" strokeWidth={2.6} />,
  },
  late: { label: t.attendance.lateShort, look: 'bg-warning', sign: m.late },
  excused: { label: t.attendance.excused, look: 'bg-text-muted', sign: m.excused },
  none: { label: m.none, look: 'border-2 border-dashed border-border', sign: null },
};
const SIZES = {
  xs: 'size-[22px] text-xs',
  sm: 'size-7 text-[13px]',
  md: 'size-9 text-[15px] min-[375px]:size-[42px] min-[375px]:text-base',
};

export const markLabel = (kind: MarkKind): string => LOOKS[kind].label;

/**
 * Davomat belgisi — DUMALOQ (egasi, 2026-12-29): ✓ keldi, ✕ kelmadi, K kechikdi, S sababli, boʻsh
 * doira — belgilanmagan. Shakl va rang faqat shu yerda; bosiladigan joyi (≥ 44 px) — oʻrab turgan
 * tugmada. `label` berilsa ekran oʻquvchisi oʻqiydi.
 */
export function MarkDot({
  kind,
  size = 'md',
  label,
}: {
  kind: MarkKind;
  size?: keyof typeof SIZES;
  label?: string;
}) {
  const { look, sign } = LOOKS[kind];
  return (
    <span
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
      className={`grid shrink-0 place-items-center rounded-full leading-none font-bold text-primary-text ${SIZES[size]} ${look}`}
    >
      {sign}
    </span>
  );
}

export interface MarkDay {
  id: string;
  /** Doira ostida: oy kuni. */
  day: number;
  kind: MarkKind;
  /** Ekran oʻquvchisi uchun: «12-dekabr». */
  date: string;
}

/** Darslar qatori: 6 ustun, doira va ostida kuni; bosiladigan joy 320 px da ham 44 px. */
export function MarkGrid(p: {
  days: readonly MarkDay[];
  picked: string | null;
  onPick: (id: string) => void;
}) {
  return (
    <ul className="grid grid-cols-6 gap-y-2">
      {p.days.map((d) => (
        <li key={d.id} className="flex justify-center">
          <button
            type="button"
            aria-label={`${d.date}: ${markLabel(d.kind)}`}
            aria-pressed={d.id === p.picked}
            onClick={() => p.onPick(d.id)}
            className={`flex min-h-[60px] w-full min-w-11 max-w-[60px] flex-col items-center justify-center gap-1 rounded-2xl active:opacity-70 ${d.id === p.picked ? 'bg-surface-alt' : ''}`}
          >
            <MarkDot kind={d.kind} />
            <span className="text-[13px] leading-none text-text-muted tabular-nums">{d.day}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
