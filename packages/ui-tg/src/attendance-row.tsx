import { miniappMessages as t } from '@lg/i18n';
import { type ReactNode, useRef } from 'react';
import { NurDot, type NurMark } from './nur-strip.js';
import { ROW_INSET } from './section.js';

/** Davomat holati (FR-ATT-1). Standart — keldi (FR-ATT-2). */
export type AttendanceMark =
  | { kind: 'present' }
  | { kind: 'absent' }
  | { kind: 'late'; minutes: number }
  | { kind: 'excused' };

const LONG_PRESS_MS = 450;

/** Holat belgisi: nur shakli + soʻz (rang yagona belgi emas). `keldi` — toʻla nur. */
export function markLook(mark: AttendanceMark): { label: string; dot: NurMark; pill: string } {
  switch (mark.kind) {
    case 'present':
      return { label: t.attendance.present, dot: 'on', pill: 'bg-warning-bg text-warning' };
    case 'absent':
      return { label: t.attendance.absent, dot: 'off', pill: 'bg-danger-bg text-danger' };
    case 'late':
      return {
        label: t.attendance.lateMinutes.replace('{n}', String(mark.minutes)),
        dot: 'half',
        pill: 'bg-surface text-text',
      };
    case 'excused':
      return { label: t.attendance.excused, dot: 'none', pill: 'bg-surface text-text-muted' };
  }
}

interface Props {
  name: string;
  mark: AttendanceMark;
  /** Ota-ona oldindan "sababli" xabar bergan (FR-ATT-7). */
  preExcused?: boolean;
  /** Teginish: keldi ↔ kelmadi. */
  onToggle: () => void;
  /** Uzoq bosish: kech qoldi / sababli menyusi. */
  onMore: () => void;
  disabled?: boolean;
  /** Qator ostidagi qo'shimcha (masalan, baho — MT-02, T-217); teginishga kirmaydi. */
  children?: ReactNode;
}

/**
 * MT-02 qatori (58 px): butun qator — bitta katta teginish maydoni (20 kishi ≤ 20 s, 11-ux §5).
 * Faqat koʻrinish oʻzgargan (redesign): teginish, uzoq bosish va nomlar avvalgidek.
 */
export function AttendanceRow(p: Props) {
  const { name, mark, preExcused, onToggle, onMore, disabled } = p;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const long = useRef(false);
  const look = markLook(mark);
  const start = () => {
    long.current = false;
    timer.current = setTimeout(() => {
      long.current = true;
      onMore();
    }, LONG_PRESS_MS);
  };
  const stop = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };
  return (
    <li className="border-b border-border last:border-0">
      <button
        type="button"
        disabled={disabled}
        aria-label={`${name}: ${look.label}`}
        onPointerDown={start}
        onPointerUp={stop}
        onPointerLeave={stop}
        onContextMenu={(e) => {
          e.preventDefault();
          if (!long.current) onMore();
          long.current = true;
        }}
        onClick={() => (long.current ? (long.current = false) : onToggle())}
        className={`flex min-h-[58px] w-full select-none items-center gap-2.5 py-2 text-left active:bg-surface disabled:opacity-60 ${ROW_INSET}`}
      >
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-base font-medium text-text">{name}</span>
          {preExcused && (
            <span className="text-[13px] text-text-muted">{t.attendance.preExcused}</span>
          )}
        </span>
        <span
          data-mark={mark.kind}
          className={`flex h-10 min-w-[92px] shrink-0 items-center justify-center gap-[7px] rounded-full px-3 text-sm font-semibold ${look.pill}`}
        >
          <NurDot mark={look.dot} size="sm" />
          {look.label}
        </span>
      </button>
      {p.children && <div className={`pb-3 ${ROW_INSET}`}>{p.children}</div>}
    </li>
  );
}
