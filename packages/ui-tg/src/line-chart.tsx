import { useId, useState } from 'react';

export interface ChartPoint {
  label: string;
  value: number;
  /** Bosilganda koʻrinadigan toʻliq matn (masalan, test nomi); boʻlmasa — `label`. */
  detail?: string;
}

interface Props {
  /** Eskidan yangiga; tor ekranda yozuvlar sigʻishi uchun 8 tadan oshmasin. */
  points: readonly ChartPoint[];
  /** Shkala tepasi: 100 ball yoki 5 baho. */
  max?: number;
  /** Tepada chapda: «Oʻrtacha, 25 ta baho». */
  caption: string;
  /** Tepada oʻngda: «88», «86%». */
  total?: string | undefined;
  /** Qiymat qoʻshimchasi (masalan, `%`) — bosilganda va ekran oʻquvchisi uchun. */
  unit?: string;
  emptyLabel: string;
}

/** Oʻzbekcha oʻnlik ajratuvchi — vergul (`4,2`); baʼzi telefonlarda `Intl` oʻzbekchani bilmaydi. */
const num = (v: number) => String(Math.round(v * 10) / 10).replace('.', ',');

const W = 340;
const H = 168;
/** Chetdagi sana («17-okt») kesilmasligi uchun. */
const LEFT = 22;
/** Oʻngda shkala sonlari turadi. */
const RIGHT = 40;
const TOP = 26;
const BOTTOM = 136;

/** Past qiymat boʻlmasa pastki qism kesiladi — oʻzgarish yaqqolroq koʻrinadi. */
function scaleOf(points: readonly ChartPoint[], max: number) {
  const low = Math.min(...points.map((p) => p.value)) < max * 0.45;
  const from = low ? 0 : max * 0.4;
  const y = (v: number) =>
    TOP + ((max - Math.min(max, Math.max(from, v))) * (BOTTOM - TOP)) / (max - from);
  return { y, lines: (low ? [1, 0.5, 0] : [1, 0.8, 0.6]).map((k) => max * k) };
}

const SMALL = 'text-[13.5px] min-[360px]:text-[11.5px]';
const VALUE = 'text-[14px] min-[360px]:text-[12px]';

function Grid({ lines, y }: { lines: readonly number[]; y: (v: number) => number }) {
  return lines.map((v) => (
    <g key={v}>
      <line x1={LEFT - 10} x2={W - RIGHT + 8} y1={y(v)} y2={y(v)} className="stroke-border" />
      <text x={W - RIGHT + 15} y={y(v) + 4} className={`fill-text-muted ${SMALL}`}>
        {num(v)}
      </text>
    </g>
  ));
}

interface Dot extends ChartPoint {
  x: number;
  y: number;
}

function Dots({ dots, filled }: { dots: readonly Dot[]; filled: number }) {
  return dots.map((p, i) => (
    <g key={`${p.label}-${i}`}>
      <circle
        cx={p.x}
        cy={p.y}
        r={i === filled ? 5 : 3.6}
        strokeWidth={2.2}
        className={`stroke-primary ${i === filled ? 'fill-primary' : 'fill-bg'}`}
      />
      <text
        x={p.x}
        y={p.y - 9}
        textAnchor="middle"
        strokeWidth={3}
        className={`fill-text stroke-bg font-bold [paint-order:stroke] ${VALUE}`}
      >
        {num(p.value)}
      </text>
      <text x={p.x} y={H - 6} textAnchor="middle" className={`fill-text-muted ${SMALL}`}>
        {p.label}
      </text>
    </g>
  ));
}

/** Tanlangan nuqta: toʻliq nomi va qiymati. */
function Picked({ p, unit }: { p: ChartPoint; unit: string }) {
  return (
    <p role="status" className="flex items-baseline justify-between gap-3 text-base text-text">
      <span className="min-w-0 break-words">{p.detail ?? p.label}</span>
      <b className="shrink-0 tabular-nums">
        {num(p.value)}
        {unit}
      </b>
    </p>
  );
}

/** Barmoq uchun: har nuqtaga butun ustun bosiladi. */
function Hits(p: {
  dots: readonly Dot[];
  step: number;
  unit: string;
  picked: number | null;
  onPick: (i: number) => void;
}) {
  const width = Math.max(24, Math.min(64, p.step || 64));
  return p.dots.map((d, i) => (
    <rect
      key={`${d.label}-${i}`}
      x={d.x - width / 2}
      y={0}
      width={width}
      height={H}
      fill="transparent"
      role="button"
      tabIndex={0}
      aria-pressed={p.picked === i}
      aria-label={`${d.detail ?? d.label}: ${num(d.value)}${p.unit}`}
      onClick={() => p.onPick(i)}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && p.onPick(i)}
      className="cursor-pointer outline-none focus-visible:stroke-primary/40"
    />
  ));
}

function Plot(p: {
  points: readonly ChartPoint[];
  max: number;
  unit: string;
  picked: number | null;
  onPick: (i: number) => void;
}) {
  const { points } = p;
  const id = `lg-${useId().replace(/\W/g, '')}`;
  const { y, lines } = scaleOf(points, p.max);
  const step = points.length > 1 ? (W - LEFT - RIGHT) / (points.length - 1) : 0;
  const dots = points.map((v, i) => ({
    ...v,
    x: step ? LEFT + i * step : (W - RIGHT + LEFT) / 2,
    y: y(v.value),
  }));
  const path = dots.map((d) => `${d.x.toFixed(1)},${d.y.toFixed(1)}`).join(' ');
  const first = dots[0];
  const last = dots.at(-1);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="group" className="max-h-64 w-full">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1" className="text-primary">
          <stop offset="0" stopColor="currentColor" stopOpacity={0.22} />
          <stop offset="1" stopColor="currentColor" stopOpacity={0} />
        </linearGradient>
      </defs>
      <Grid lines={lines} y={y} />
      {first && last && first !== last && (
        <>
          <polygon
            points={`${first.x},${BOTTOM + 6} ${path} ${last.x},${BOTTOM + 6}`}
            fill={`url(#${id})`}
          />
          <polyline
            points={path}
            fill="none"
            strokeWidth={2.4}
            strokeLinejoin="round"
            strokeLinecap="round"
            className="stroke-primary"
          />
        </>
      )}
      <Dots dots={dots} filled={p.picked ?? dots.length - 1} />
      <Hits dots={dots} step={step} unit={p.unit} picked={p.picked} onPick={p.onPick} />
    </svg>
  );
}

/**
 * Bitta chiziqli grafik (T-564, FR-GRD-5): tepasida nimaligi va oʻrtachasi, ostida sanalar.
 * Nuqta bosilsa — toʻliq nomi va qiymati. Boʻsh / bitta nuqta / koʻp.
 */
export function LineChart({ points, max = 100, caption, total, unit = '', emptyLabel }: Props) {
  const [picked, setPicked] = useState<number | null>(null);
  if (points.length === 0)
    return (
      <p className="rounded-[18px] bg-bg px-4 py-10 text-center text-base text-text-muted">
        {emptyLabel}
      </p>
    );
  const current = picked === null ? undefined : points[picked];
  return (
    <section
      aria-label={caption}
      className="flex flex-col gap-2 rounded-[18px] bg-bg px-3.5 pt-3 pb-3 desk:border desk:border-border"
    >
      <p className="flex items-baseline justify-between gap-3">
        <span className="min-w-0 text-[15px] text-text-muted">{caption}</span>
        {total && <b className="shrink-0 text-xl text-text tabular-nums">{total}</b>}
      </p>
      <Plot points={points} max={max} unit={unit} picked={picked} onPick={setPicked} />
      {current && <Picked p={current} unit={unit} />}
    </section>
  );
}
