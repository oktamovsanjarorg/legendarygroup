import { formatYmd, miniappMessages as t } from '@lg/i18n';
import { CalendarDays } from 'lucide-react';
import { type ChangeEvent, type InputHTMLAttributes, useId, useRef, useState } from 'react';
import { DatePicker } from './date-picker.js';
import { FIELD_BOX, FIELD_LABEL } from './field-style.js';

const d = t.deskTables;
const FIRST = '1940-01-01';
const LAST = '2100-12-31';

/** «31.12.2026» yoki «2026-12-31» → `YYYY-MM-DD`; bunday kun yo'q bo'lsa — `null`. */
export function parseDate(text: string): string | null {
  const local = /^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/.exec(text.trim());
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text.trim());
  const [y, m, day] = local ? [local[3], local[2], local[1]] : iso ? [iso[1], iso[2], iso[3]] : [];
  if (!y || !m || !day) return null;
  const date = new Date(Date.UTC(Number(y), Number(m) - 1, Number(day)));
  const ymd = date.toISOString().slice(0, 10);
  return ymd === `${y}-${m.padStart(2, '0')}-${day.padStart(2, '0')}` ? ymd : null;
}

export interface DateFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label: string;
  hint?: string;
  error?: string | null;
}

const emit = (props: DateFieldProps, value: string) =>
  props.onChange?.({
    target: { value },
    currentTarget: { value },
  } as ChangeEvent<HTMLInputElement>);

/** Yozilayotgan matn: tashqaridan qiymat almashsa — qaytadan olinadi. */
function useDraft(props: DateFieldProps) {
  const value = String(props.value ?? '');
  const shown = (ymd: string) => (ymd ? formatYmd(ymd) : '');
  const [draft, setDraft] = useState({ of: value, text: shown(value) });
  if (draft.of !== value) setDraft({ of: value, text: shown(value) });
  const min = String(props.min || FIRST);
  const max = String(props.max || LAST);
  const type = (text: string) => {
    const ymd = parseDate(text);
    const next = ymd && ymd >= min && ymd <= max ? ymd : '';
    setDraft({ of: next, text });
    emit(props, next);
  };
  const pick = (ymd: string) => {
    setDraft({ of: ymd, text: shown(ymd) });
    emit(props, ymd);
  };
  const bad = draft.text.trim().length >= 10 && !value;
  return { value, text: draft.text, min, max, type, pick, bad };
}

/** Taqvim ochilganda qiymat yo'q bo'lsa — bugun (chegaradan chiqmasin). */
function shownDay(value: string, min: string, max: string): string {
  if (value) return value;
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tashkent' }).format();
  return today < min ? min : today > max ? max : today;
}

function Note({ problem, hint }: { problem: string | null; hint: string | undefined }) {
  if (problem)
    return (
      <p role="alert" className="px-1 text-sm text-danger">
        {problem}
      </p>
    );
  return hint ? <p className="px-1 text-sm text-text-muted">{hint}</p> : null;
}

/**
 * Kompyuterdagi sana maydoni: ilovaning o'z yozuvi (kk.oo.yyyy) va o'z taqvimi — brauzer tili
 * (mm/dd/yyyy) aralashmaydi. Taqvim maydon ostida ochiladi.
 */
export function DateField(props: DateFieldProps) {
  const { label, hint, error, id, className = '', disabled, onBlur } = props;
  const auto = useId();
  const input = useRef<HTMLInputElement>(null);
  const inputId = id ?? auto;
  const [open, setOpen] = useState(false);
  const f = useDraft(props);
  const problem = error ?? (f.bad ? d.dateBad : null);
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={inputId} className={FIELD_LABEL}>
        {label}
      </label>
      <div className="flex gap-2">
        <input
          ref={input}
          onBlur={onBlur}
          id={inputId}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          placeholder={d.dateHint}
          value={f.text}
          disabled={disabled}
          aria-invalid={problem ? true : undefined}
          onChange={(e) => f.type(e.target.value)}
          className={`min-h-11 min-w-0 flex-1 px-4 tabular-nums ${FIELD_BOX} ${className}`}
        />
        <button
          type="button"
          aria-label={`${d.dateOpen}: ${label}`}
          aria-expanded={open}
          disabled={disabled}
          onClick={() => setOpen(!open)}
          className="grid size-11 shrink-0 place-items-center self-center rounded-xl border border-border bg-bg text-link hover:border-primary/40 disabled:opacity-50"
        >
          <CalendarDays className="size-5" aria-hidden />
        </button>
      </div>
      {open && !disabled && (
        <div className="max-w-sm rounded-[18px] border border-border">
          <DatePicker
            value={shownDay(f.value, f.min, f.max)}
            min={f.min}
            max={f.max}
            onChange={(ymd) => {
              f.pick(ymd);
              setOpen(false);
              // «Chiqilganda saqlanadigan» maydonlar uchun: tanlovdan keyin fokus maydonda.
              input.current?.focus();
            }}
          />
        </div>
      )}
      <Note problem={problem} hint={hint} />
    </div>
  );
}
