import { formatPhone, miniappMessages as t } from '@lg/i18n';
import { ToneIcon } from '@lg/ui-tg';
import { ChevronRight, Phone } from 'lucide-react';

/** Roʻyxat qatori — qoʻngʻiroq (`tel:`), ilovadan chiqmasdan. `Section` ichida. */
export const CallRow = (p: { phone: string; title: string }) => (
  <li>
    <a
      href={`tel:${p.phone}`}
      className="flex min-h-14 items-center gap-3 px-3.5 py-2 hover:bg-surface active:bg-surface"
    >
      <ToneIcon icon={Phone} tone="green" />
      <span className="min-w-0 flex-1 text-base font-semibold text-text">{p.title}</span>
      <ChevronRight className="-mr-1 size-5 shrink-0 text-text-muted/70 desk:hidden" aria-hidden />
    </a>
  </li>
);

/** Qator oʻngidagi yumaloq qoʻngʻiroq tugmasi — kartaga kirmasdan. */
export const CallDot = (p: { phone: string; name: string }) => (
  <a
    href={`tel:${p.phone}`}
    aria-label={`${t.staffKit.call}: ${p.name}, ${formatPhone(p.phone)}`}
    className="flex size-11 shrink-0 items-center justify-center rounded-full active:opacity-70"
  >
    <ToneIcon icon={Phone} tone="green" />
  </a>
);
