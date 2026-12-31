import { ACQUISITION_SOURCES } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { InlineButton, RowField, Section, TextArea, useMainButton } from '@lg/ui-tg';
import { type LeadForm, leadReady } from '../../data/staff-leads.js';
import { Fields, Screen } from './form-kit.js';
import { PillSection } from './pick-kit.js';

const c = t.leads;
const NONE = '';

export interface LeadFormViewProps {
  title: string;
  form: LeadForm;
  courses: readonly { id: string; name: string }[];
  saving: boolean;
  onForm: (f: LeadForm) => void;
  onSave: () => void;
  /** Shu telefonda ochiq lid bor (409). */
  onExisting?: () => void;
}

/** «Yangi qiziqqan» va «Tahrirlash» — bitta shakl. */
export function LeadFormView(p: LeadFormViewProps) {
  const { form, onForm } = p;
  useMainButton({
    text: c.save,
    disabled: !leadReady(form),
    loading: p.saving,
    onClick: p.onSave,
  });
  return (
    <Screen title={p.title} narrow>
      {p.onExisting && <InlineButton onClick={p.onExisting}>{c.openExisting}</InlineButton>}
      <Section>
        <RowField
          label={c.fullName}
          autoComplete="off"
          value={form.fullName}
          onChange={(e) => onForm({ ...form, fullName: e.target.value })}
        />
        <RowField
          label={c.phone}
          type="tel"
          inputMode="tel"
          value={form.phone}
          onChange={(e) => onForm({ ...form, phone: e.target.value })}
        />
      </Section>
      <PillSection
        title={c.course}
        value={form.courseId ?? NONE}
        options={[
          ...p.courses.map((x) => ({ value: x.id, label: x.name })),
          { value: NONE, label: c.noCourse },
        ]}
        onChange={(v) => onForm({ ...form, courseId: v || null })}
      />
      <PillSection
        title={c.source}
        value={form.source}
        options={ACQUISITION_SOURCES.map((value) => ({ value, label: c.sources[value] }))}
        onChange={(source) => onForm({ ...form, source })}
      />
      <Fields>
        <TextArea
          label={c.notes}
          placeholder={c.optional}
          rows={2}
          maxLength={2000}
          value={form.notes}
          onChange={(e) => onForm({ ...form, notes: e.target.value })}
        />
      </Fields>
    </Screen>
  );
}
