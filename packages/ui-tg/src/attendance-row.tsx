import type { ReactNode } from 'react';
import { Avatar } from './avatar.js';
import { MarkDot, markLabel } from './mark-dot.js';

/** Davomat holati (FR-ATT-1). Standart — keldi (FR-ATT-2). */
export type AttendanceMark =
  | { kind: 'present' }
  | { kind: 'absent' }
  | { kind: 'late'; minutes: number }
  | { kind: 'excused' };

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

/** Dumaloq belgi (`MarkDot`); bosiladigan joyi 44 px — doira undan kichik boʻlsa ham. */
function MarkButton(p: Props) {
  const kind = p.unmarked ? 'none' : p.mark.kind;
  return (
    <button
      type="button"
      aria-label={`${p.name}: ${markLabel(kind)}`}
      disabled={p.disabled || p.locked}
      onClick={p.onToggle}
      className={`grid size-11 shrink-0 place-items-center rounded-full transition-opacity active:opacity-70 ${p.locked ? '' : 'disabled:opacity-60'}`}
    >
      <MarkDot kind={kind} />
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
