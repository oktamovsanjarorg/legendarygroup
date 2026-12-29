import type { ReactNode } from 'react';
export interface NowCardProps {
  /** Tepada chapda: «Hozir ishlanyapti». */
  label: string;
  /** Tepada oʻngda: «ertaga 20:00 gacha». */
  when?: string | undefined;
  title: string;
  subtitle: ReactNode;
  /** Pastdagi chiziq, 0…100; berilmasa chiziq yoʻq. */
  percent?: number;
  onClick: () => void;
}

/** Koʻk karta: hozir ketayotgan bitta ish (test, dars) va qancha bajarilgani. */
export function NowCard(p: NowCardProps) {
  return (
    <button
      type="button"
      onClick={p.onClick}
      className="flex w-full flex-col items-start rounded-[20px] bg-primary px-4 pt-3.5 pb-4 text-left text-primary-text active:opacity-90"
    >
      <span className="flex w-full flex-wrap justify-between gap-x-3 text-[14.5px] text-primary-text/90">
        <span>{p.label}</span>
        {p.when && <span>{p.when}</span>}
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
    </button>
  );
}
