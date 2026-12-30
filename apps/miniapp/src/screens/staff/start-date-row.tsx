import { formatDate, miniappMessages as t } from '@lg/i18n';
import { RowValue } from '@lg/ui-tg';

const c = t.staffNew;

/** `2026-12-26` → «26-dekabr»; boshqa yil boʻlsa — yili bilan. */
export function dayText(ymd: string, today: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return '—';
  const withYear = ymd.slice(0, 4) !== today.slice(0, 4);
  return formatDate(new Date(`${ymd}T12:00:00+05:00`), { withYear });
}

/** Shu, lekin bugungi kun «Bugun, …» deb. */
export function startDateText(ymd: string, today: string): string {
  const text = dayText(ymd, today);
  return ymd === today ? c.startToday.replace('{date}', text) : text;
}

/** «Kelgan sanasi»: kun yozuvda, bosilsa — telefonning oʻz kalendari. */
export function StartDateRow(p: {
  label?: string;
  value: string;
  today: string;
  /** Eng kech kun; yoʻq — kelajak ham mumkin (guruhga yozish). */
  max?: string;
  min?: string;
  error?: string | null;
  /** Kun hali tanlanmagan boʻlsa: yozuv va oʻngdagi amal nomi. */
  empty?: { text: string; action: string } | undefined;
  min?: string;
  onPick: (ymd: string) => void;
}) {
  const label = p.label ?? c.startDate;
  return (
    <li className="relative focus-within:bg-primary/5 active:bg-surface">
      <RowValue
        label={label}
        value={p.value || !p.empty ? startDateText(p.value, p.today) : p.empty.text}
        after={
          <span className="text-[15px] font-semibold text-link">
            {p.value || !p.empty ? c.change : p.empty.action}
          </span>
        }
      />
      {p.error && (
        <p role="alert" className="px-3.5 pb-2.5 text-sm text-danger">
          {p.error}
        </p>
      )}
      <input
        type="date"
        aria-label={label}
        aria-invalid={p.error ? true : undefined}
        value={p.value}
        min={p.min}
        max={p.max}
        min={p.min}
        onChange={(e) => p.onPick(e.target.value)}
        onClick={(e) => e.currentTarget.showPicker?.()}
        className="absolute inset-0 size-full cursor-pointer opacity-0"
      />
    </li>
  );
}
