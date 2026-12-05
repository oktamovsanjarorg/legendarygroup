import { webMessages as t } from '@lg/i18n';
import { type SectionDraft, parseSections, sectionsTotal } from '@lg/ui-core';
import { Button, Drawer, Field } from '@lg/ui-web';
import { useState } from 'react';

const ff = t.tests.form;
/** API `CreateTestRequest` chegarasi bilan mos amaliy yuqori chegara (Mini App bilan bir xil). */
const MAX_TOTAL = 1000;

export interface NewTest {
  title: string;
  date: string;
  maxScore: number;
  /** T-302: bo'limlar (ixtiyoriy) — bo'lsa maks. ball ularning yig'indisi. */
  sections: { name: string; maxScore: number }[];
}

function SectionRows(p: { rows: SectionDraft[]; onChange: (rows: SectionDraft[]) => void }) {
  const patch = (key: number, part: Partial<SectionDraft>) =>
    p.onChange(p.rows.map((r) => (r.key === key ? { ...r, ...part } : r)));
  const nextKey = Math.max(0, ...p.rows.map((r) => r.key)) + 1;
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="font-medium">{ff.sections}</legend>
      <p className="text-text-muted">{ff.sectionsHint}</p>
      {p.rows.map((r) => (
        <div key={r.key} className="flex items-end gap-2">
          <div className="flex-1">
            <Field
              label={ff.sectionName}
              value={r.name}
              maxLength={50}
              onChange={(e) => patch(r.key, { name: e.target.value })}
            />
          </div>
          <div className="w-28">
            <Field
              label={ff.sectionMax}
              type="number"
              min={1}
              value={r.max}
              onChange={(e) => patch(r.key, { max: e.target.value.replace(/\D/g, '') })}
            />
          </div>
          <Button variant="ghost" onClick={() => p.onChange(p.rows.filter((x) => x.key !== r.key))}>
            {ff.removeSection}
          </Button>
        </div>
      ))}
      <div>
        <Button
          variant="ghost"
          onClick={() => p.onChange([...p.rows, { key: nextKey, name: '', max: '' }])}
        >
          {ff.addSection}
        </Button>
      </div>
    </fieldset>
  );
}

export function TestFormDrawer(p: {
  today: string;
  onSubmit: (v: NewTest) => void;
  onClose: () => void;
  saving?: boolean;
  error?: string;
}) {
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(p.today);
  const [max, setMax] = useState('100');
  const [rows, setRows] = useState<SectionDraft[]>([]);
  const [invalid, setInvalid] = useState<string | null>(null);
  const sections = parseSections(rows, MAX_TOTAL);
  const sum = sections && sections.length > 0 ? sectionsTotal(sections) : null;
  const submit = () => {
    if (sections === null) return setInvalid(ff.sectionInvalid);
    const maxScore = sum ?? Number(max);
    if (title.trim().length < 1 || !Number.isInteger(maxScore) || maxScore <= 0)
      return setInvalid(ff.invalid);
    setInvalid(null);
    p.onSubmit({ title: title.trim(), date, maxScore, sections });
  };
  return (
    <Drawer open title={ff.title} closeLabel={t.common.cancel} onClose={p.onClose}>
      <div className="flex flex-col gap-4 text-sm">
        <Field label={ff.titleLabel} value={title} onChange={(e) => setTitle(e.target.value)} />
        <Field
          label={ff.dateLabel}
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
        />
        <Field
          label={ff.maxLabel}
          type="number"
          min={1}
          value={sum === null ? max : String(sum)}
          readOnly={rows.length > 0}
          onChange={(e) => setMax(e.target.value)}
          error={invalid ?? undefined}
        />
        <SectionRows rows={rows} onChange={setRows} />
        {p.error && (
          <p role="alert" className="text-danger">
            {p.error}
          </p>
        )}
        <Button onClick={submit} loading={p.saving}>
          {ff.submit}
        </Button>
      </div>
    </Drawer>
  );
}
