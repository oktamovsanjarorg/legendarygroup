/**
 * Ustunli grafik va chiziqli oʻlchagich (docs/redesign/DESIGN.md): kutubxonasiz, CSS.
 * Qiymat `bigint` boʻlishi mumkin (soʻm): ulush butun sonlarda hisoblanadi, pul float'ga oʻtmaydi.
 */
type Amount = number | bigint;

const toBig = (a: Amount): bigint => (typeof a === 'bigint' ? a : BigInt(Math.round(a)));

/** `value / max` ulushi, 0–100 (foizning oʻndan biri aniqligida). */
export function sharePercent(value: Amount, max: Amount): number {
  const v = toBig(value);
  const m = toBig(max);
  if (m <= 0n || v <= 0n) return 0;
  return v >= m ? 100 : Number((v * 1000n) / m) / 10;
}

export interface BarItem {
  /** Ustun ostida: «Okt», «3-hafta». */
  label: string;
  value: Amount;
  /** Ustun ustida: qisqa qiymat («48,7»). Boʻlmasa — koʻrsatilmaydi. */
  caption?: string;
  /** `night` — joriy davr, `light` — urgʻu, `muted` — qolganlari. */
  tone?: 'muted' | 'night' | 'light';
}

const BAR = { muted: 'bg-surface-alt', night: 'bg-night', light: 'bg-light' } as const;

interface BarsProps {
  items: readonly BarItem[];
  /** Soʻz bilan xulosa — ekran oʻquvchi shuni oʻqiydi (ustunlar bezak). */
  label: string;
}

export function Bars({ items, label }: BarsProps) {
  const max = items.reduce((m, i) => (toBig(i.value) > m ? toBig(i.value) : m), 0n);
  return (
    <div role="img" aria-label={label} className="flex h-[120px] items-end gap-2">
      {items.map((i) => (
        <div
          key={i.label}
          className="flex h-full min-w-0 flex-1 flex-col items-center gap-[5px] text-xs text-text-muted"
        >
          {i.caption && <b className="text-[12.5px] font-semibold text-text">{i.caption}</b>}
          <span className="flex min-h-0 w-full flex-1 items-end">
            <span
              data-tone={i.tone ?? 'muted'}
              className={`w-full rounded-t-md rounded-b-sm ${BAR[i.tone ?? 'muted']}`}
              style={{ height: `${sharePercent(i.value, max)}%`, minHeight: 2 }}
            />
          </span>
          <span className="max-w-full truncate">{i.label}</span>
        </div>
      ))}
    </div>
  );
}

const FILL = { night: 'bg-night', light: 'bg-light', danger: 'bg-danger' } as const;

interface MeterProps {
  value: Amount;
  max: Amount;
  /** «12 oʻrindan 9 tasi band» — foiz emas, sanoq. */
  label: string;
  tone?: keyof typeof FILL;
}

export function Meter({ value, max, label, tone = 'night' }: MeterProps) {
  const pct = sharePercent(value, max);
  return (
    <div
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pct)}
      className="h-2 overflow-hidden rounded bg-surface"
    >
      <div className={`h-full rounded ${FILL[tone]}`} style={{ width: `${pct}%` }} />
    </div>
  );
}
