import { type ReactNode, useId } from 'react';

/** Koʻp qatorli matn maydoni. */
export function TextField({
  label,
  value,
  onChange,
  max,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  max: number;
}) {
  const id = useId();
  return (
    <div className="u-field">
      <label htmlFor={id}>{label}</label>
      <textarea
        id={id}
        className="u-field-v"
        rows={4}
        maxLength={max}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}

/** Yorliq va tayyor tarkib (chiplar). */
export const FieldGroup = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="u-field">
    <label>{label}</label>
    {children}
  </div>
);

export const Section = ({ children }: { children: ReactNode }) => (
  <div className="u-sec">{children}</div>
);

/** `Section` ichidagi qator: `center` — amal (urgʻu rangida, oʻrtada). */
export const Row = (p: { title: string; center?: boolean; onClick: () => void }) => (
  <button type="button" className={p.center ? 'u-row u-act' : 'u-row'} onClick={p.onClick}>
    <span className="u-row-g">{p.title}</span>
  </button>
);

export const Banner = ({ children }: { children: ReactNode }) => (
  <div className="u-banner" role="status">
    <span className="u-banner-tx">{children}</span>
  </div>
);

export const Note = ({ children }: { children: ReactNode }) => <p className="u-note">{children}</p>;

/** Amal natijasi: ekran oʻqigichga ham aytiladi. */
export const Toast = ({ children }: { children: ReactNode }) => (
  <div className="u-toast" role="status">
    {children}
  </div>
);

/** Boʻsh holat va xato: nima boʻldi va hozir nima qilish mumkin. */
export function EmptyState(p: { title: string; text: string; action?: ReactNode }) {
  return (
    <div className="u-empty">
      <b>{p.title}</b>
      <p>{p.text}</p>
      {p.action}
    </div>
  );
}

const Bone = ({ width, height }: { width: string; height?: number }) => (
  <div className="u-sk" style={{ width, height }} aria-hidden="true" />
);

/** Yuklanayotgan ro'yxat: aylanadigan belgi emas, skelet. */
export function SkeletonRows({ count, label }: { count: number; label: string }) {
  return (
    <div className="u-sec" role="status" aria-busy="true" aria-label={label}>
      {Array.from({ length: count }, (_, i) => (
        <div className="u-row" key={i}>
          <div className="u-row-g">
            <Bone width="60%" />
            <div style={{ marginTop: 8 }}>
              <Bone width="40%" height={11} />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
