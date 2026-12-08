import { resultsMessages as t } from '@lg/i18n';
import { KpiTile, Segmented, StatusChip, useMainButton } from '@lg/ui-tg';
import type { Span } from '../../data/results.js';
import { SPANS } from '../../data/results.js';
import { pctText, type Tone } from '../../data/results-format.js';
import { PeriodBar } from '../staff/kit.js';

const u = t.ui;

export interface PeriodProps {
  period: string;
  current: string;
  span: Span;
  onStep: (s: -1 | 1) => void;
  onSpan: (s: Span) => void;
}

/** Davr: oy / 3 oy / yil va oy almashtirish (tanlangan oy bilan tugaydi). */
export function PeriodControls(p: PeriodProps) {
  return (
    <div className="flex flex-col gap-2">
      <Segmented<`${Span}`>
        label={u.spanLabel}
        value={`${p.span}`}
        options={SPANS.map((s) => ({ value: `${s}`, label: u.span[s] }))}
        onChange={(v) => p.onSpan(Number(v) as Span)}
      />
      <PeriodBar period={p.period} current={p.current} onStep={p.onStep} />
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
  <div className="grid grid-cols-2 gap-2 desk:grid-cols-4">
    {items.map((k) => (
      <KpiTile key={k.label} label={k.label} value={k.value} tone={k.tone} onClick={k.onClick} />
    ))}
  </div>
);

export interface FileProps {
  busy: boolean;
  onSend: () => void;
}

/**
 * Fayl (ADR 0011, T-224): MainButton → PDF va Excel botga kartochka boʻlib keladi. Yuklab olish
 * olib tashlandi — Telegram ichida koʻp qurilmada ishlamadi (egasi, 2026-12-08).
 */
export function FileMenu(p: FileProps) {
  useMainButton({ text: u.bot, loading: p.busy, onClick: p.onSend });
  return null;
}

/** Foiz belgisi: rang yagona belgi emas — qiymat matn bilan ham (design-system §1). */
export const PctChip = ({ value, tone }: { value: number | null; tone: Tone }) => (
  <StatusChip tone={tone === 'default' ? 'muted' : tone}>{pctText(value)}</StatusChip>
);
