import { miniappMessages as t } from '@lg/i18n';
import { Check, type LucideIcon, Minus, X } from 'lucide-react';
import type { ReactNode } from 'react';
import { Avatar } from './avatar.js';

/** Davomat holati (FR-ATT-1). Standart — keldi (FR-ATT-2). */
export type AttendanceMark =
  | { kind: 'present' }
  | { kind: 'absent' }
  | { kind: 'late'; minutes: number }
  | { kind: 'excused' };

interface Look {
  icon: LucideIcon;
  label: string;
  /** Bosiladigan (toʻliq rang) va yopilgan (och) koʻrinishi. */
  solid: string;
  soft: string;
}

const CAME = { icon: Check, solid: 'bg-success', soft: 'bg-success-bg text-success' };
const LOOKS: Record<AttendanceMark['kind'], Look> = {
  present: { ...CAME, label: t.attendance.present },
  late: { ...CAME, label: t.attendance.lateShort },
  absent: {
    icon: X,
    label: t.attendance.absent,
    solid: 'bg-danger',
    soft: 'bg-danger-bg text-danger',
  },
  excused: {
    icon: X,
    label: t.attendance.excused,
    solid: 'bg-warning',
    soft: 'bg-warning-bg text-warning',
  },
};
const UNMARKED: Look = {
  icon: Minus,
  label: t.staffAttendance.unmarked,
  solid: 'bg-text-muted',
  soft: 'bg-surface-alt text-text-muted',
};

interface Props {
  name: string;
  mark: AttendanceMark;
  /** Ism tagida: izoh, kelmaslik sababi, kechikish daqiqasi. */
  note?: ReactNode;
  /** ✓ ↔ ✕. */
  onToggle: () => void;
  disabled?: boolean;
  /** Davomat yopilgan (BR-30): faqat koʻrish. */
  locked?: boolean;
  /** Belgi hali qoʻyilmagan (yopilgan darsda ✓ boʻlib koʻrinmasin). */
  unmarked?: boolean;
  /** Ism bosilganda (izoh oynasi); yoʻq — ism bosilmaydi. */
  onName?: () => void;
  /** Ism tugmasining vazifasi (ekran oʻquvchisi uchun). */
  nameHint?: string;
  /** Oynasi ochiq qator. */
  active?: boolean;
  /** Ism va belgi orasida — baho katagi. */
  field?: ReactNode;
}

function MarkButton(p: Props) {
  const look = p.unmarked ? UNMARKED : LOOKS[p.mark.kind];
  const Icon = look.icon;
  return (
    <button
      type="button"
      aria-label={`${p.name}: ${look.label}`}
      disabled={p.disabled || p.locked}
      onClick={p.onToggle}
      className={`grid h-11 w-[46px] shrink-0 place-items-center rounded-[13px] transition-colors active:opacity-70 ${p.locked ? look.soft : `${look.solid} text-primary-text disabled:opacity-60`}`}
    >
      <Icon className="size-[22px]" strokeWidth={2.4} aria-hidden />
    </button>
  );
}

/**
 * MT-02 qatori: odam doirasi, ism (bosilsa — izoh oynasi) | baho katagi | ✓/✕. Roʻyxatdan bir
 * marta oʻtiladi (egasi, 2026-12-29). Uzun ism kesilmaydi — keyingi qatorga oʻtadi (320 px).
 */
export function AttendanceRow(p: Props) {
  const who = (
    <>
      <span className="max-[339px]:hidden">
        <Avatar name={p.name} size="sm" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-base leading-snug font-medium break-words text-text">{p.name}</span>
        {p.onName && p.nameHint && <span className="sr-only">: {p.nameHint}</span>}
        {p.note && (
          <span className="text-sm leading-snug break-words text-text-muted">{p.note}</span>
        )}
      </span>
    </>
  );
  const cls = 'flex min-h-11 min-w-0 flex-1 items-center gap-2.5 text-left';
  return (
    <li
      className={`flex min-h-[57px] items-center gap-2 px-3.5 py-1.5 min-[375px]:gap-2.5 ${p.active ? 'bg-primary/10' : ''}`}
    >
      {p.onName ? (
        <button type="button" onClick={p.onName} className={`${cls} active:opacity-60`}>
          {who}
        </button>
      ) : (
        <div className={cls}>{who}</div>
      )}
      {p.field}
      <MarkButton {...p} />
    </li>
  );
}
