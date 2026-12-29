import type { ReactNode } from 'react';
export interface NowCardProps {
  /** Tepada chapda: «Hozir ishlanyapti», «Dars ketyapti». */
  label: string;
  /** Tepada oʻngda: «ertaga 20:00 gacha», «11:00–12:30». */
  when?: string | undefined;
  title: string;
  subtitle: ReactNode;
  /** Pastdagi chiziq, 0…100; berilmasa chiziq yoʻq. */
  percent?: number;
  /** Karta ichidagi oq tugma nomi; berilmasa kartaning oʻzi bosiladi. */
  action?: string;
  onClick: () => void;
}

const CARD =
  'flex w-full flex-col items-start rounded-[20px] bg-primary px-4 pt-3.5 pb-4 text-left';

function Body(p: NowCardProps) {
  return (
    <>
      <span className="flex w-full flex-wrap justify-between gap-x-3 text-[14.5px] text-primary-text/90">
        <span>{p.label}</span>
        {p.when && <span className="tabular-nums">{p.when}</span>}
      </span>
      <span className="mt-1 max-w-full text-[22px] leading-tight font-bold break-words">
        {p.title}
      </span>
      <span className="mt-0.5 max-w-full text-[15px] leading-snug break-words text-primary-text/90">
        {p.subtitle}
      </span>
      {p.percent !== undefined && (
        <span
          aria-hidden
          className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-primary-text/25"
        >
          <span
            className="block h-full rounded-full bg-primary-text"
            style={{ width: `${Math.min(100, Math.max(0, p.percent))}%` }}
          />
        </span>
      )}
    </>
  );
}

/** Koʻk karta: hozir ketayotgan bitta ish (test, dars) — qancha bajarilgani yoki bitta tugmasi. */
export function NowCard(p: NowCardProps) {
  if (!p.action)
    return (
      <button
        type="button"
        onClick={p.onClick}
        className={`${CARD} text-primary-text transition-opacity hover:opacity-95 active:opacity-90`}
      >
        <Body {...p} />
      </button>
    );
  return (
    <div className={`${CARD} text-primary-text`}>
      <Body {...p} />
      <button
        type="button"
        onClick={p.onClick}
        className="mt-3.5 min-h-[46px] w-full rounded-[14px] bg-bg px-3 text-base font-semibold text-link transition-opacity hover:opacity-90 active:opacity-85 desk:w-auto desk:px-8"
      >
        {p.action}
      </button>
    </div>
  );
}
