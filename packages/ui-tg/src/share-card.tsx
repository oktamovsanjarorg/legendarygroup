import { type IconTone, TONE_COLORS } from './icon-tone.js';

export interface ShareItem {
  key: string;
  label: string;
  /** Tayyor yozilgan qiymat: «9 900 000». */
  value: string;
  /** Ulushi, 0…100. */
  percent: number;
  tone: IconTone;
}

/** Bitta butunning boʻlaklari: yigʻma chiziq, ostida nomi, qiymati va foizi. */
export const ShareCard = ({ items }: { items: readonly ShareItem[] }) => (
  <div className="flex flex-col gap-3 rounded-[18px] bg-bg px-3.5 py-4 desk:border desk:border-border">
    <span aria-hidden className="flex h-3.5 gap-0.5 overflow-hidden rounded-full">
      {items
        .filter((x) => x.percent > 0)
        .map((x) => (
          <span
            key={x.key}
            className="min-w-1"
            style={{ flex: `${x.percent} 0 0%`, backgroundColor: TONE_COLORS[x.tone] }}
          />
        ))}
    </span>
    <ul className="flex flex-col gap-2.5">
      {items.map((x) => (
        <li key={x.key} className="flex items-center gap-3 text-base text-text">
          <span
            aria-hidden
            className="size-3 shrink-0 rounded-[4px]"
            style={{ backgroundColor: TONE_COLORS[x.tone] }}
          />
          <span className="min-w-0 flex-1 break-words">{x.label}</span>
          <span className="shrink-0 font-bold tabular-nums">{x.value}</span>
          <span className="w-10 shrink-0 text-right text-sm text-text-muted tabular-nums">
            {x.percent}%
          </span>
        </li>
      ))}
    </ul>
  </div>
);
