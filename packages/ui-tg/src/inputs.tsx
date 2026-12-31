import { type InputHTMLAttributes, type TextareaHTMLAttributes, useId } from 'react';
import { DateField } from './date-field.js';
import { useWide } from './desk.js';
import { FIELD_BOX, FIELD_LABEL } from './field-style.js';

interface TextAreaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string;
  error?: string | null;
}

/** Ko'p qatorli matn (izoh, e'lon, fikr) — yorliq ko'rinadi, xato maydon ostida (11-ux §4.8). */
export function TextArea({ label, error, id, className = '', ...props }: TextAreaProps) {
  const auto = useId();
  const inputId = id ?? auto;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={inputId} className={FIELD_LABEL}>
        {label}
      </label>
      <textarea
        id={inputId}
        rows={5}
        aria-invalid={error ? true : undefined}
        className={`min-h-28 w-full resize-none p-4 ${FIELD_BOX} ${className}`}
        {...props}
      />
      {error && (
        <p role="alert" className="px-1 text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

interface SegmentedProps<T extends string> {
  label: string;
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
}

/** Ikki-uch variantdan tanlash (masalan, izoh ko'rinishi) — radio guruh semantikasi. */
export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: SegmentedProps<T>) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="flex rounded-[14px] bg-border/70 p-[3px] desk:w-fit desk:min-w-[min(18rem,100%)] desk:max-w-full desk:self-start"
    >
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          onClick={() => onChange(o.value)}
          className={`min-h-10 flex-1 rounded-[11px] px-1 desk:min-h-[38px] desk:flex-auto desk:px-2.5 text-[clamp(13px,3.75vw,15px)] leading-tight ${o.value === value ? 'bg-bg font-bold text-link' : 'text-text-muted hover:text-text'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  hint?: string;
  error?: string | null;
}

/** Bir qatorli maydon (nom, sana, son) — yorliq ko'rinadi, xato maydon ostida (11-ux §4.8). */
export function TextField(p: TextFieldProps) {
  const wide = useWide();
  // Kompyuterda sana — ilovaning o'z taqvimi; telefonda tizimniki qoladi.
  return wide && p.type === 'date' ? <DateField {...p} /> : <PlainField {...p} />;
}

function PlainField({ label, hint, error, id, className = '', ...props }: TextFieldProps) {
  const auto = useId();
  const inputId = id ?? auto;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={inputId} className={FIELD_LABEL}>
        {label}
      </label>
      <input
        id={inputId}
        aria-invalid={error ? true : undefined}
        className={`min-h-12 w-full px-4 desk:min-h-11 ${FIELD_BOX} ${className}`}
        {...props}
      />
      {error ? (
        <p role="alert" className="px-1 text-sm text-danger">
          {error}
        </p>
      ) : (
        hint && <p className="px-1 text-sm text-text-muted">{hint}</p>
      )}
    </div>
  );
}
