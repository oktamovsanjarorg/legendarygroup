import { miniappMessages as t } from '@lg/i18n';
import { InlineButton, TextField } from '@lg/ui-tg';
import { X } from 'lucide-react';
import { type SectionDraft, sectionIssues } from '@lg/ui-core';

interface Props {
  rows: readonly SectionDraft[];
  maxTotal: number;
  onChange: (rows: SectionDraft[]) => void;
}

const fill = (s: string, n: number) => s.replace('{n}', String(n));

/** MT-07a bo'limlar (FR-GRD-3): nom + maks. ball; xato faqat to'ldirilgan maydonda ko'rinadi. */
export function SectionsEditor({ rows, maxTotal, onChange }: Props) {
  const issues = sectionIssues(rows, maxTotal);
  const patch = (key: number, part: Partial<SectionDraft>) =>
    onChange(rows.map((r) => (r.key === key ? { ...r, ...part } : r)));
  const add = () =>
    onChange([...rows, { key: Math.max(0, ...rows.map((r) => r.key)) + 1, name: '', max: '' }]);
  return (
    <section className="flex flex-col gap-2">
      <h2 className="px-4 text-sm uppercase tracking-wide text-text-muted">
        {t.testCreate.sections}
      </h2>
      <p className="px-4 text-sm text-text-muted">{t.testCreate.sectionsHint}</p>
      {rows.map((r, i) => (
        <div key={r.key} className="flex items-start gap-2 rounded-xl bg-surface p-2">
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <TextField
              label={fill(t.testCreate.sectionName, i + 1)}
              value={r.name}
              maxLength={50}
              error={r.name !== '' && issues[i]?.name ? t.testCreate.sectionNameError : null}
              onChange={(e) => patch(r.key, { name: e.target.value })}
            />
            <TextField
              label={fill(t.testCreate.sectionMax, i + 1)}
              inputMode="numeric"
              value={r.max}
              error={
                r.max !== '' && issues[i]?.max
                  ? t.testCreate.sectionMaxError.replace('{max}', String(maxTotal))
                  : null
              }
              onChange={(e) => patch(r.key, { max: e.target.value.replace(/\D/g, '').slice(0, 4) })}
            />
          </div>
          <button
            type="button"
            aria-label={t.testCreate.removeSection}
            onClick={() => onChange(rows.filter((x) => x.key !== r.key))}
            className="flex size-11 shrink-0 items-center justify-center rounded-lg text-text-muted active:opacity-60"
          >
            <X className="size-5" aria-hidden />
          </button>
        </div>
      ))}
      <div className="flex justify-start">
        <InlineButton onClick={add}>{t.testCreate.addSection}</InlineButton>
      </div>
    </section>
  );
}
