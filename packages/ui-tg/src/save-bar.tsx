import type { ReactNode } from 'react';

interface Props {
  children: string;
  onClick: () => void;
  loading?: boolean;
  /** Tugma ustidagi bitta qator (masalan, «Oʻzgartirish sababini yozish»). */
  above?: ReactNode;
}

/**
 * Sahifa ichidagi «Saqlash»: uzun roʻyxatda ham pastki menyu ustida turadi (11-ux §4.1 istisnosi).
 * Orqasi sahifa fonida: roʻyxat tugma va menyu orasidan koʻrinmaydi. Fon rangidagi soya — oradagi
 * 8 px ni yopadi va kasr zichlikdagi ekranlarda (2.625x) chetida ingichka chiziq qoldirmaydi.
 * Bosilganda maydon fokusi yoʻqolmaydi — klaviatura yopilib, tugma barmoq ostidan siljimaydi.
 */
export function SaveBar({ children, onClick, loading = false, above }: Props) {
  return (
    <div
      className="sticky z-10 -mx-3.5 flex flex-col gap-2 bg-surface px-3.5 pt-2 pb-1 shadow-[0_6px_4px_6px_var(--color-surface)] desk:mx-0 desk:px-0 desk:pb-3"
      style={{ bottom: 'var(--lg-tab-space, var(--lg-safe-bottom, 0px))' }}
    >
      {above}
      <button
        type="button"
        disabled={loading}
        aria-busy={loading || undefined}
        onPointerDown={(e) => e.preventDefault()}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => {
          (document.activeElement as HTMLElement | null)?.blur();
          onClick();
        }}
        className="min-h-[52px] w-full rounded-2xl bg-primary px-2 text-[clamp(14px,4.1vw,16px)] leading-tight font-semibold text-balance text-primary-text active:brightness-90 disabled:brightness-90 desk:mx-auto desk:block desk:max-w-md"
      >
        {children}
      </button>
    </div>
  );
}
