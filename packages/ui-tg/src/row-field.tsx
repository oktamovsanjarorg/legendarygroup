import {
  type InputHTMLAttributes,
  type ReactNode,
  type TextareaHTMLAttributes,
  useId,
  useLayoutEffect,
  useRef,
} from 'react';
import { DateField } from './date-field.js';
import { useWide } from './desk.js';

interface RowFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'children'> {
  label: string;
  hint?: string;
  error?: string | null;
}

/**
 * Karta ichidagi ramkasiz maydon: tepada kichik yorliq, ostida yozuv. Butun qator bosiladi.
 * Xato — shu qatorning oʻzida (11-ux §4.8).
 */
export function RowField(p: RowFieldProps) {
  const wide = useWide();
  if (wide && p.type === 'date') {
    const { type: _type, ...date } = p;
    return (
      <li className="px-3.5 py-2.5">
        <DateField {...date} />
      </li>
    );
  }
  return <PlainRow {...p} />;
}

function PlainRow({ label, hint, error, id, className = '', ...props }: RowFieldProps) {
  const auto = useId();
  const inputId = id ?? auto;
  const note = error ?? hint;
  return (
    <li className="transition-colors focus-within:bg-primary/5">
      <label htmlFor={inputId} className="flex cursor-text flex-col px-3.5 pt-2.5 pb-2">
        <span className="text-sm text-text-muted">{label}</span>
        <input
          id={inputId}
          aria-invalid={error ? true : undefined}
          aria-describedby={note ? `${inputId}-note` : undefined}
          className={`min-h-8 w-full min-w-0 appearance-none bg-transparent text-[17px] font-semibold text-text outline-none placeholder:font-normal placeholder:text-text-muted/70 ${className}`}
          {...props}
        />
      </label>
      {note && (
        <p
          id={`${inputId}-note`}
          role={error ? 'alert' : undefined}
          className={`px-3.5 pb-2.5 text-sm ${error ? 'text-danger' : 'text-text-muted'}`}
        >
          {note}
        </p>
      )}
    </li>
  );
}

/** Yozuv + oʻngda bitta amal yoki qiymat; `RowField` bilan bir xil koʻrinishda. */
export function RowValue(p: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  after?: ReactNode;
}) {
  return (
    <div className="flex items-center gap-3 px-3.5 py-2.5">
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-sm text-text-muted">{p.label}</span>
        <span className="text-[17px] leading-snug font-semibold break-words text-text">
          {p.value}
        </span>
        {p.hint && <span className="text-sm text-text-muted">{p.hint}</span>}
      </span>
      {p.after && <span className="shrink-0">{p.after}</span>}
    </div>
  );
}

/** `RowField` koʻrinishidagi koʻp qatorli yozuv: matn oʻrami bilan pastga oʻsadi, yonga surilmaydi. */
export function RowArea(p: TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string }) {
  const { label, id, value, ...props } = p;
  const auto = useId();
  const inputId = id ?? auto;
  const ref = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    if (el.scrollHeight > 0) el.style.height = `${el.scrollHeight}px`;
  }, [value]);
  return (
    <li className="transition-colors focus-within:bg-primary/5">
      <label htmlFor={inputId} className="flex cursor-text flex-col px-3.5 pt-2.5 pb-2">
        <span className="text-sm text-text-muted">{label}</span>
        <textarea
          ref={ref}
          id={inputId}
          rows={1}
          value={value}
          className="min-h-8 w-full min-w-0 resize-none appearance-none overflow-hidden bg-transparent py-1 text-[17px] leading-snug font-semibold text-text outline-none placeholder:font-normal placeholder:text-text-muted/70"
          {...props}
        />
      </label>
    </li>
  );
}
