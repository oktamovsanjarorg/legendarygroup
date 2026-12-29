interface Props {
  children: string;
  onClick: () => void;
  loading?: boolean;
}

/**
 * Sahifa ichidagi «Saqlash»: uzun roʻyxatda ham pastki menyu ustida turadi (11-ux §4.1 istisnosi).
 * Bosilganda maydon fokusi yoʻqolmaydi — klaviatura yopilib, tugma barmoq ostidan siljimaydi.
 */
export function SaveBar({ children, onClick, loading = false }: Props) {
  return (
    <div
      className="sticky z-10 pt-1 desk:bottom-0! desk:bg-surface desk:py-3"
      style={{ bottom: 'calc(var(--lg-tab-space, calc(var(--lg-safe-bottom, 0px) + 6px)) + 4px)' }}
    >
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
        className="min-h-[52px] w-full rounded-2xl desk:mx-auto desk:block desk:max-w-md bg-primary px-2 text-[clamp(14px,4.1vw,16px)] leading-tight font-semibold text-balance text-primary-text shadow-[0_4px_14px_rgb(11_20_46/0.16)] active:brightness-90 disabled:brightness-90"
      >
        {children}
      </button>
    </div>
  );
}
