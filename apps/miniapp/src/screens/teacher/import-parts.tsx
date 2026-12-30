import { miniappMessages as t, scoreText } from '@lg/i18n';
import { ToneIcon } from '@lg/ui-tg';
import { FileSpreadsheet } from 'lucide-react';
import type { ReactNode } from 'react';

const x = t.testImport;

/** Koʻk karta: tayyor / aniqlash kerak (yoki oʻrtacha ball) / saqlanmaydi. */
export function ReviewHero({ cells }: { cells: readonly { value: string; label: string }[] }) {
  return (
    <dl className="grid grid-cols-3 rounded-[20px] bg-primary py-3 text-center text-primary-text">
      {cells.map((c, i) => (
        <div
          key={c.label}
          className={`flex min-w-0 flex-col px-1 ${i > 0 ? 'border-l border-primary-text/25' : ''}`}
        >
          <dt className="order-2 text-[clamp(11.5px,3.4vw,13.5px)] leading-tight text-primary-text/90">
            {c.label}
          </dt>
          <dd className="order-1 text-[1.625rem] leading-tight font-bold tabular-nums">
            {c.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export interface ReadFileInfo {
  name: string;
  /** Fayldan oʻqilgan qatorlar. */
  count: number;
  /** Yoʻq boʻlsa — fayl endi almashtirilmaydi. */
  onReplace?: (() => void) | undefined;
}

export function FileCard({ name, count, onReplace }: ReadFileInfo) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 rounded-[18px] bg-bg px-3.5 py-2 desk:border desk:border-border">
      <ToneIcon icon={FileSpreadsheet} tone="green" />
      {/* Tor telefonda nom siqilmaydi — «Almashtirish» pastki qatorga tushadi. */}
      <span className="flex min-w-[7.5rem] flex-1 flex-col">
        <span className="line-clamp-2 text-base leading-snug font-semibold [overflow-wrap:anywhere] text-text">
          {name}
        </span>
        <span className="text-sm text-text-muted">{x.readRows.replace('{n}', String(count))}</span>
      </span>
      {onReplace && (
        <button
          type="button"
          onClick={onReplace}
          className="ml-auto min-h-11 shrink-0 pl-1 text-[14.5px] font-semibold text-link hover:underline active:opacity-60"
        >
          {x.replace}
        </button>
      )}
    </div>
  );
}

const tone = (share: number) =>
  share >= 0.7
    ? { text: 'text-success', bar: 'bg-success' }
    : share >= 0.45
      ? { text: 'text-warning', bar: 'bg-warning' }
      : { text: 'text-danger', bar: 'bg-danger' };

/** Ball va ostida rangli chiziq. */
export function Score({ value, max }: { value: number; max: number }) {
  const share = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
  const c = tone(share);
  return (
    <span className="flex w-12 shrink-0 flex-col items-end gap-0.5">
      <b className={`text-[19px] leading-tight tabular-nums ${c.text}`}>{scoreText(value)}</b>
      <span aria-hidden className="block h-1 w-full overflow-hidden rounded-full bg-surface-alt">
        <span className={`block h-full ${c.bar}`} style={{ width: `${share * 100}%` }} />
      </span>
    </span>
  );
}

/** Qator: bosiladigan boʻlsa (xatoni tuzatish) — tugma. */
export function ReviewLine({
  onClick,
  children,
}: {
  onClick?: (() => void) | undefined;
  children: ReactNode;
}) {
  const cls = 'flex min-h-14 w-full items-center gap-3 px-3.5 py-2 text-left';
  return (
    <li className="break-inside-avoid">
      {onClick ? (
        <button
          type="button"
          onClick={onClick}
          className={`${cls} hover:bg-surface active:bg-surface`}
        >
          {children}
        </button>
      ) : (
        <div className={cls}>{children}</div>
      )}
    </li>
  );
}
