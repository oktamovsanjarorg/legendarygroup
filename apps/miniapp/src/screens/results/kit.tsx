import { formatYmd, miniappMessages as m, resultsMessages as t } from '@lg/i18n';
import { KpiTile, PrimaryButton, Segmented, StatusChip, useMainButton } from '@lg/ui-tg';
import { CalendarDays } from 'lucide-react';
import type { Span } from '../../data/results.js';
import { SPANS } from '../../data/results.js';
import { pctText, type Tone } from '../../data/results-format.js';
import { addDays } from '../../data/time.js';
import { PeriodBar, StepBar } from '../staff/kit.js';

const u = t.ui;

export interface PeriodProps {
  period: string;
  current: string;
  span: Span;
  onStep: (s: -1 | 1) => void;
  onSpan: (s: Span) => void;
  /** «Kun» tanlanganda (T-238), `YYYY-MM-DD`. */
  day: string;
  today: string;
  onDay: (ymd: string) => void;
}

/** Kompyuterda maydonning oʻzi bosilsa taqvim ochilmaydi; eski WebView'da — oddiy maydon. */
function openPicker(input: HTMLInputElement): void {
  try {
    input.showPicker();
  } catch {
    input.focus();
  }
}

/** Kun: yonma-yon qadam yoki sanani bosib taqvimdan; kelajak yoʻq. */
function DayBar({ day, today, onDay }: Pick<PeriodProps, 'day' | 'today' | 'onDay'>) {
  return (
    <StepBar
      label={
        // Sana oʻz formatimizda; ustidagi koʻrinmas maydon telefon taqvimini ochadi.
        <span className="relative flex min-h-11 items-center gap-2 rounded-xl bg-bg px-4 focus-within:ring-2 focus-within:ring-primary">
          <CalendarDays className="size-5 text-link" aria-hidden />
          <span className="tabular-nums">{formatYmd(day)}</span>
          <input
            type="date"
            aria-label={u.dayLabel}
            value={day}
            max={today}
            onClick={(e) => openPicker(e.currentTarget)}
            // Tozalangan yoki kelajak sana — oldingi tanlov qoladi.
            onChange={(e) => {
              const v = e.target.value;
              if (v && v <= today) onDay(v);
            }}
            className="absolute inset-0 size-full cursor-pointer opacity-0"
          />
        </span>
      }
      prevLabel={m.staffAttendance.prevDay}
      nextLabel={m.staffAttendance.nextDay}
      nextDisabled={day >= today}
      onStep={(s) => onDay(addDays(day, s))}
    />
  );
}

/** Davr: kun / oy / 3 oy / yil va kun yoki oy almashtirish (tanlangan oy bilan tugaydi). */
export function PeriodControls(p: PeriodProps) {
  return (
    <div className="flex flex-col gap-2">
      <Segmented<`${Span}`>
        label={u.spanLabel}
        value={`${p.span}`}
        options={SPANS.map((s) => ({ value: `${s}`, label: u.span[s] }))}
        onChange={(v) => p.onSpan(Number(v) as Span)}
      />
      {p.span === 0 ? (
        <DayBar day={p.day} today={p.today} onDay={p.onDay} />
      ) : (
        <PeriodBar period={p.period} current={p.current} onStep={p.onStep} />
      )}
    </div>
  );
}

export interface Kpi {
  label: string;
  value: string;
  tone?: Tone;
  onClick?: () => void;
}

export const KpiGrid = ({ items }: { items: readonly Kpi[] }) => (
  <div className="desk:@container">
    <div className="grid grid-cols-2 gap-2 @lg:grid-cols-4">
      {items.map((k) => (
        <KpiTile key={k.label} label={k.label} value={k.value} tone={k.tone} onClick={k.onClick} />
      ))}
    </div>
  </div>
);

export interface FileProps {
  busy: boolean;
  onSend: () => void;
}

/**
 * Fayl (ADR 0011, T-224): MainButton → PDF va Excel botga kartochka boʻlib keladi. Yuklab olish
 * olib tashlandi — Telegram ichida koʻp qurilmada ishlamadi (egasi, 2026-12-08).
 * `inline` — sahifa ichida ham koʻrinadigan tugma va izoh (egasi MainButton'ni topa olmadi).
 */
export function FileMenu(p: FileProps & { inline?: boolean }) {
  useMainButton({ text: u.bot, loading: p.busy, onClick: p.onSend });
  if (!p.inline) return null;
  return (
    <div className="flex flex-col gap-1 px-1">
      <PrimaryButton onClick={p.onSend} disabled={p.busy}>
        {u.bot}
      </PrimaryButton>
      <p className="text-center text-sm text-text-muted">{u.botHint}</p>
    </div>
  );
}

/** Foiz belgisi: rang yagona belgi emas — qiymat matn bilan ham (design-system §1). */
export const PctChip = ({ value, tone }: { value: number | null; tone: Tone }) => (
  <StatusChip tone={tone === 'default' ? 'muted' : tone}>{pctText(value)}</StatusChip>
);
