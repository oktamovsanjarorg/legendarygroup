import { ListItem, Section } from '@lg/ui-tg';
import { Plus } from 'lucide-react';
import type { ReactNode } from 'react';

/** Xodim shakllari va kartochkalarining umumiy bo'laklari (Q-99). */

export function Screen(p: {
  /** Yoʻq boʻlsa — sarlavha sahifaning oʻzida (oʻquvchi kartasi boʻlaklari). */
  title?: ReactNode;
  subtitle?: ReactNode;
  /** Sarlavha oʻngida: davr almashtirgich, «+ Yangi»; tor ekranda ostiga tushadi. */
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <main className="flex flex-col gap-4 px-3.5 pt-3 pb-6">
      {(p.title || p.subtitle) && (
        <header className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <div className="flex min-w-0 flex-col gap-1 px-1">
            {p.title && <h1 className="text-2xl font-bold text-text">{p.title}</h1>}
            {p.subtitle && <p className="text-sm text-text-muted">{p.subtitle}</p>}
          </div>
          {p.action}
        </header>
      )}
      {p.children}
    </main>
  );
}

/** «+ Yangi»: sarlavha oʻngida (oʻquvchi, guruh qoʻshish). */
export const NewButton = (p: { label: string; text: string; onClick: () => void }) => (
  <button
    type="button"
    aria-label={p.label}
    onClick={p.onClick}
    className="flex min-h-11 shrink-0 items-center gap-2 rounded-[14px] bg-primary px-4 text-base font-semibold text-primary-text active:opacity-80"
  >
    <Plus className="size-5" aria-hidden />
    {p.text}
  </button>
);

/** Kiritish maydonlari guruhi. */
export const Fields = (p: { title?: string; footer?: ReactNode; children: ReactNode }) => (
  <Section title={p.title} footer={p.footer}>
    <li className="flex flex-col gap-3 px-3.5 py-3">{p.children}</li>
  </Section>
);

export interface InfoItem {
  label: string;
  value: ReactNode;
}

/** Ma'lumot qatorlari: qiymati yo'qlar tushib qoladi. */
export function InfoSection(p: { title?: string; items: readonly (InfoItem | null)[] }) {
  const shown = p.items.filter((i): i is InfoItem => i !== null && Boolean(i.value));
  if (shown.length === 0) return null;
  return (
    <Section title={p.title}>
      {shown.map((i) => (
        <ListItem key={i.label} title={i.value} subtitle={i.label} />
      ))}
    </Section>
  );
}

/** Bo'sh qator (ro'yxat ichida). */
export const EmptyRow = ({ text }: { text: string }) => (
  <li className="px-3.5 py-3 text-sm text-text-muted">{text}</li>
);
