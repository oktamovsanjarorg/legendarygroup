import type { ReactNode } from 'react';
import { type IconTone, TONE_COLORS } from './icon-tone.js';

/** `attention` — ish kutyapti, `now` — ketyapti, `done` — belgilangan, `idle` — hali yoki bekor. */
export type LessonTone = 'attention' | 'now' | 'done' | 'idle';

const BAR: Record<LessonTone, string> = {
  attention: 'bg-danger/75',
  now: 'bg-primary',
  done: 'bg-success/70',
  idle: 'bg-border',
};

const BUTTON =
  'min-h-10 shrink-0 rounded-xl px-3 text-sm font-semibold whitespace-nowrap min-[375px]:px-3.5';

const LOOK = {
  primary: 'bg-primary text-primary-text',
  soft: 'bg-primary/10 text-link',
};

/** Butun qator bitta tugma boʻlganda uning oʻngidagi koʻrinishi: «Ball kiritish», «Sozlash». */
export const RowAction = (p: { tone?: keyof typeof LOOK; children: ReactNode }) => (
  <span className={`inline-flex items-center ${LOOK[p.tone ?? 'primary']} ${BUTTON}`}>
    {p.children}
  </span>
);

/** Qator ichidagi kichik asosiy tugma («Belgilash», «Toʻladi»). */
export function RowButton(p: {
  /** Ekran o'quvchisi uchun to'liq nomi: «9-A matematika, 09:00: Belgilash». */
  label?: string;
  tone?: keyof typeof LOOK;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={p.label}
      disabled={p.disabled}
      onClick={p.onClick}
      className={`active:opacity-80 disabled:opacity-50 ${BUTTON} ${LOOK[p.tone ?? 'primary']}`}
    >
      {p.children}
    </button>
  );
}

/** «Hozir» — dars ketyapti (nuqta va matn, rangning oʻzi emas). */
export const NowTag = ({ children }: { children: ReactNode }) => (
  <span className="flex items-center gap-1.5 rounded-[10px] bg-primary/10 px-2.5 py-1 text-sm font-semibold whitespace-nowrap text-link">
    <span aria-hidden className="size-[7px] rounded-full bg-primary" />
    {children}
  </span>
);

export interface LessonRowProps {
  start: string;
  end?: string;
  title: string;
  subtitle?: ReactNode;
  tone: LessonTone;
  /** Chiziq rangi — guruhniki (jadvalda guruhlar ajralib turadi); yoʻq boʻlsa — holatniki. */
  color?: IconTone | undefined;
  /** Bekor qilingan: ustidan chizilgan. */
  off?: boolean;
  /** O'ngda: holat matni, `NowTag` yoki `RowButton`. */
  after?: ReactNode;
  /** Qatorning o'zi bosilganda (o'ngdagi tugmadan tashqari hamma joyi). */
  onClick?: () => void;
  /** Kompyuterda oʻngda ochilib turgan dars. */
  selected?: boolean;
}

/**
 * Dars qatori: vaqti | rangli chiziq | guruhi va ustozi | holati yoki tugmasi. Qator tugmasi butun
 * qatorni qoplaydi, o'ngdagi tugma uning ustida turadi (ichma-ich tugma bo'lmaydi).
 */
export function LessonRow(p: LessonRowProps) {
  return (
    <li>
      <div className="relative flex min-h-[62px] items-center gap-2.5 px-3.5 py-2 min-[375px]:gap-3">
        {p.onClick && (
          <button
            type="button"
            aria-label={`${p.start} · ${p.title}`}
            aria-current={p.selected || undefined}
            onClick={p.onClick}
            className={`absolute inset-0 active:bg-surface ${p.selected ? 'bg-primary/10' : 'hover:bg-surface'}`}
          />
        )}
        <span className="pointer-events-none relative flex w-[42px] shrink-0 flex-col text-right leading-tight tabular-nums">
          <span className="text-base font-semibold text-text">{p.start}</span>
          {p.end && <span className="text-[13.5px] text-text-muted">{p.end}</span>}
        </span>
        <span
          aria-hidden
          className={`pointer-events-none relative min-h-[38px] w-1 shrink-0 self-stretch rounded-full ${p.color ? '' : BAR[p.tone]}`}
          style={p.color && { backgroundColor: TONE_COLORS[p.color] }}
        />
        <span className="pointer-events-none relative flex min-w-0 flex-1 flex-col">
          <span
            className={`line-clamp-2 text-base leading-snug font-semibold break-words ${p.off ? 'text-text-muted line-through' : 'text-text'}`}
          >
            {p.title}
          </span>
          {p.subtitle && (
            <span className="line-clamp-2 text-sm leading-snug text-text-muted">{p.subtitle}</span>
          )}
        </span>
        {p.after && (
          <span className="pointer-events-none relative shrink-0 text-sm text-text-muted [&_button]:pointer-events-auto">
            {p.after}
          </span>
        )}
      </div>
    </li>
  );
}
