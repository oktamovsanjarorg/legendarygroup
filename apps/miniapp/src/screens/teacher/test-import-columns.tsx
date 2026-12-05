import type { ImportColumns, TestSection } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { Section, useBackButton, useMainButton } from '@lg/ui-tg';
import { useState } from 'react';
import { columnLetter } from '../../data/tests-map.js';

interface Props {
  headers: readonly string[];
  sections: readonly TestSection[];
  value: ImportColumns;
  loading?: boolean;
  onApply: (columns: ImportColumns) => void;
  onCancel: () => void;
}

function ColumnSelect(p: {
  label: string;
  value: number | null;
  headers: readonly string[];
  optional?: boolean;
  onChange: (v: number | null) => void;
}) {
  return (
    <label className="flex items-center justify-between gap-3 px-4 py-3">
      <span className="text-[15px] text-text">{p.label}</span>
      <select
        aria-label={p.label}
        value={p.value ?? ''}
        onChange={(e) => p.onChange(e.target.value === '' ? null : Number(e.target.value))}
        className="max-w-[55%] truncate rounded-lg border border-border bg-bg px-2 py-1.5 text-[15px] text-text"
      >
        {p.optional && <option value="">{t.testImport.columnNone}</option>}
        {p.headers.map((h, i) => (
          <option key={i} value={i + 1}>
            {h ? `${columnLetter(i + 1)} · ${h}` : columnLetter(i + 1)}
          </option>
        ))}
      </select>
    </label>
  );
}

/**
 * MT-08a Ustunlarni moslashtirish (FR-GRD-4): har maydon — fayldagi ustun. MainButton «Qo'llash»
 * qayta oldindan ko'radi; tasdiqlangan import bilan moslashtirish eslab qolinadi.
 */
export function ImportColumnsView(p: Props) {
  const [cols, setCols] = useState<ImportColumns>(p.value);
  const valid = cols.code !== null || cols.name !== null;
  const headers = p.headers.length > 0 ? p.headers : ['', '', ''];
  useBackButton(p.onCancel);
  useMainButton({
    text: t.testImport.columnsApply,
    onClick: () => valid && p.onApply(cols),
    disabled: !valid,
    loading: p.loading === true,
  });
  const set = (patch: Partial<ImportColumns>) => setCols((c) => ({ ...c, ...patch }));
  return (
    <main className="flex flex-col gap-4 p-2 pt-3">
      <header className="px-2">
        <h1 className="text-xl font-semibold text-text">{t.testImport.columnsTitle}</h1>
        <p className="text-sm text-text-muted">{t.testImport.columnsHint}</p>
      </header>
      {!valid && (
        <p role="alert" className="mx-2 rounded-xl bg-danger-bg p-3 text-sm text-danger">
          {t.testImport.columnsNeedStudent}
        </p>
      )}
      <Section>
        <ColumnSelect
          label={t.testImport.fields.studentId}
          value={cols.code}
          headers={headers}
          optional
          onChange={(code) => set({ code })}
        />
        <ColumnSelect
          label={t.testImport.fields.student}
          value={cols.name}
          headers={headers}
          optional
          onChange={(name) => set({ name })}
        />
        <ColumnSelect
          label={t.testImport.fields.score}
          value={cols.score}
          headers={headers}
          onChange={(score) => score !== null && set({ score })}
        />
        {p.sections.map((sec) => (
          <ColumnSelect
            key={sec.name}
            label={t.testImport.fields.section.replace('{name}', sec.name)}
            value={cols.sections[sec.name] ?? null}
            headers={headers}
            onChange={(c) => c !== null && set({ sections: { ...cols.sections, [sec.name]: c } })}
          />
        ))}
      </Section>
    </main>
  );
}
