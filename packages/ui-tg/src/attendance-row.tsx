import { miniappMessages as t } from '@lg/i18n';
import type { ReactNode } from 'react';
import { type ChipTone, StatusChip } from './status-chip.js';

/** Davomat holati (FR-ATT-1). Standart — keldi (FR-ATT-2). */
export type AttendanceMark =
  | { kind: 'present' }
  | { kind: 'absent' }
  | { kind: 'late'; minutes: number }
  | { kind: 'excused' };

const CHIPS: Record<AttendanceMark['kind'], { tone: ChipTone; label: string }> = {
  present: { tone: 'success', label: t.attendance.present },
  absent: { tone: 'danger', label: t.attendance.absent },
  late: { tone: 'warning', label: t.attendance.lateShort },
  excused: { tone: 'muted', label: t.attendance.excused },
};

const UNMARKED = { tone: 'muted' as ChipTone, label: t.staffAttendance.unmarked };

interface Props {
  name: string;
  mark: AttendanceMark;
  /** Ism tagidagi kichik matn: kelmaslik sababi, kechikish daqiqasi. */
  note?: ReactNode;
  /** Teginish: holat navbat bilan almashadi. */
  onToggle: () => void;
  disabled?: boolean;
  /** Davomat yopilgan (BR-30): faqat koʻrish — bosilmaydi, lekin ism xira emas. */
  locked?: boolean;
  /** Belgi hali qoʻyilmagan (yopilgan darsda «Keldi» deb koʻrinmasin). */
  unmarked?: boolean;
  /** Ism va holat orasida (baho katagi) — teginishga kirmaydi. */
  field?: ReactNode;
  /** Holatdan keyin (izoh qalami) — teginishga kirmaydi. */
  action?: ReactNode;
  /** Qator ostida (izoh, 0–5 baho tugmalari) — teginishga kirmaydi. */
  children?: ReactNode;
}

/**
 * MT-02 qatori (ustoz-1b maketi): ism | baho katagi | holat | qalam. Holat tugmasi butun qatorni
 * qoplaydi (20 kishi ≤ 20 s, 11-ux §5), katak va qalam uning ustida turadi. Uzun ism kesilmaydi —
 * ikkinchi qatorga oʻtadi (320 px).
 */
export function AttendanceRow(p: Props) {
  const chip = p.unmarked ? UNMARKED : CHIPS[p.mark.kind];
  return (
    <li className="border-b border-border last:border-0">
      <div className="relative flex min-h-13 items-center gap-1.5 py-1 pr-3 pl-4 min-[360px]:gap-2">
        <button
          type="button"
          disabled={p.disabled || p.locked}
          aria-label={`${p.name}: ${chip.label}`}
          onClick={p.onToggle}
          className="absolute inset-0 enabled:active:bg-surface"
        />
        <div
          className={`pointer-events-none relative flex min-w-0 flex-1 flex-col ${p.disabled && !p.locked ? 'opacity-60' : ''}`}
        >
          <span className="text-base leading-snug break-words text-text">{p.name}</span>
          {p.note && <span className="text-sm break-words text-text-muted">{p.note}</span>}
        </div>
        {p.field && <div className="relative shrink-0">{p.field}</div>}
        <span className="pointer-events-none relative shrink-0">
          <StatusChip tone={chip.tone}>{chip.label}</StatusChip>
        </span>
        {p.action && <div className="relative -mr-2 shrink-0">{p.action}</div>}
      </div>
      {p.children && <div className="px-4 pb-3">{p.children}</div>}
    </li>
  );
}
