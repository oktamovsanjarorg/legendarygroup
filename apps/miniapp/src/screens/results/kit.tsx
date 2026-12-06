import { miniappMessages as m, resultsMessages as t } from '@lg/i18n';
import { ActionSheet, KpiTile, Segmented, StatusChip, useMainButton } from '@lg/ui-tg';
import { useState } from 'react';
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
  onDownload: (format: 'pdf' | 'excel') => void;
  onSend: () => void;
}

/**
 * «Yuklab olish» (ADR 0011): MainButton → PDF, Excel yoki botga kartochka. Telegram'ning
 * o'z tugmasi — har ekranda bir xil joyda.
 */
export function FileMenu(p: FileProps) {
  const [open, setOpen] = useState(false);
  useMainButton({ text: u.file, loading: p.busy, onClick: () => setOpen(true) });
  const pick = (f: () => void) => () => {
    setOpen(false);
    f();
  };
  return (
    <ActionSheet
      open={open}
      title={u.file}
      cancelLabel={m.staffKit.cancel}
      onClose={() => setOpen(false)}
      actions={[
        { label: u.pdf, onSelect: pick(() => p.onDownload('pdf')) },
        { label: u.excel, onSelect: pick(() => p.onDownload('excel')) },
        { label: u.bot, onSelect: pick(p.onSend) },
      ]}
    />
  );
}

/** Foiz belgisi: rang yagona belgi emas — qiymat matn bilan ham (design-system §1). */
export const PctChip = ({ value, tone }: { value: number | null; tone: Tone }) => (
  <StatusChip tone={tone === 'danger' ? 'danger' : tone === 'warning' ? 'warning' : 'muted'}>
    {pctText(value)}
  </StatusChip>
);
