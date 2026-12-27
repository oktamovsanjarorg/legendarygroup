import { ANSWER_REVEAL, ONLINE_TEMPLATES } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { FIELD_LABEL, Segmented, TextArea, TextField } from '@lg/ui-tg';
import type { ReactNode } from 'react';
import type { NewTestForm } from '../../data/new-test-form.js';

const n = t.newTest;

const Choice = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="flex flex-col gap-1.5">
    <span className={FIELD_LABEL}>{label}</span>
    {children}
  </div>
);

interface Props {
  form: NewTestForm;
  onForm: (patch: Partial<NewTestForm>) => void;
}

/** Boshlanishi, tugashi va ishlash vaqti. */
function Times({ form, onForm }: Props) {
  return (
    <>
      <TextField
        label={n.startsAt}
        hint={n.startsAtHint}
        type="datetime-local"
        value={form.opensAt}
        onChange={(e) => onForm({ opensAt: e.target.value })}
      />
      <TextField
        label={n.closesAt}
        hint={n.closesAtHint}
        type="datetime-local"
        value={form.closesAt}
        onChange={(e) => onForm({ closesAt: e.target.value })}
      />
      <TextField
        label={n.timeLimit}
        hint={n.timeLimitHint}
        inputMode="numeric"
        value={form.timeLimit}
        onChange={(e) => onForm({ timeLimit: e.target.value.replace(/\D/gu, '').slice(0, 3) })}
      />
    </>
  );
}

/** «Qoʻshimcha»: hammasi ixtiyoriy; yopiq turganda ostida qoʻyilgan cheklovlar yoziladi. */
export function NewTestMore({ form, onForm }: Props) {
  return (
    <div className="flex flex-col gap-4">
      <Times form={form} onForm={onForm} />
      <Choice label={n.scoring}>
        <Segmented
          label={n.scoring}
          value={form.scoring}
          options={ONLINE_TEMPLATES.map((x) => ({ value: x.id, label: n.scorings[x.id] }))}
          onChange={(scoring) => onForm({ scoring })}
        />
      </Choice>
      <Choice label={n.variants}>
        <Segmented
          label={n.variants}
          value={form.variants}
          options={[
            { value: '4', label: 'A–D' },
            { value: '5', label: 'A–E' },
          ]}
          onChange={(variants) => onForm({ variants })}
        />
      </Choice>
      <Choice label={n.reveal}>
        <Segmented
          label={n.reveal}
          value={form.reveal}
          options={[...ANSWER_REVEAL].reverse().map((x) => ({ value: x, label: n.reveals[x] }))}
          onChange={(reveal) => onForm({ reveal })}
        />
      </Choice>
      <div className="flex flex-col gap-1.5">
        <TextArea
          label={n.written}
          rows={2}
          className="min-h-20"
          value={form.written}
          autoCapitalize="none"
          autoCorrect="off"
          onChange={(e) => onForm({ written: e.target.value })}
        />
        <p className="px-2 text-sm text-text-muted">{n.writtenHint}</p>
      </div>
    </div>
  );
}
