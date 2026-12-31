import { ACQUISITION_SOURCES, GENDERS } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import {
  ListItem,
  PillChoice,
  RowField,
  Section,
  SectionTitle,
  ToneIcon,
  useMainButton,
} from '@lg/ui-tg';
import { Link2 } from 'lucide-react';
import { useState } from 'react';
import { type StudentForm, studentFormReady } from '../../data/staff-profile.js';
import { Screen } from './form-kit.js';
import { ConfirmSheet } from './kit.js';

const c = t.staffProfile;
const h = t.studentHome;
const g = t.studentGroup;

/** Oʻquvchining oʻz Telegrami: notoʻgʻri hisob ulanib qolsa — uziladi (T-126, D6). */
function TelegramSection(p: { busy: boolean; onUnlink: () => void }) {
  const [ask, setAsk] = useState(false);
  return (
    <>
      <Section title={g.ifNeeded}>
        <ListItem
          before={<ToneIcon icon={Link2} tone="slate" />}
          title={h.unlink}
          subtitle={g.linkedNow}
          chevron
          disabled={p.busy}
          onClick={() => setAsk(true)}
        />
      </Section>
      <ConfirmSheet
        open={ask}
        danger
        title={h.unlinkTitle}
        action={h.unlink}
        onClose={() => setAsk(false)}
        onConfirm={p.onUnlink}
      >
        <p className="px-4 pb-3 text-sm text-text-muted">{h.unlinkText}</p>
      </ConfirmSheet>
    </>
  );
}

function Pills<T extends string>(p: {
  title: string;
  value: T | null;
  options: readonly { value: T; label: string }[];
  onChange: (v: T | null) => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      <SectionTitle>{p.title}</SectionTitle>
      <PillChoice label={p.title} value={p.value} options={p.options} onChange={p.onChange} />
    </div>
  );
}

type TextKey = 'fullName' | 'phone' | 'school' | 'grade' | 'notes';

/** Shaxsiy ma'lumotlar tahriri (FR-STU-1). */
export function StudentEditView(p: {
  /** Saqlangan ism — sarlavha ostida. */
  student: string;
  form: StudentForm;
  today: string;
  saving: boolean;
  onForm: (f: StudentForm) => void;
  onSave: () => void;
  telegram: { linked: boolean; busy: boolean; onUnlink: () => void };
}) {
  const { form, today, onForm } = p;
  useMainButton({
    text: c.save,
    disabled: !studentFormReady(form, today),
    loading: p.saving,
    onClick: p.onSave,
  });
  const text = (key: TextKey, label: string) => ({
    label,
    value: form[key],
    onChange: (e: { target: { value: string } }) => onForm({ ...form, [key]: e.target.value }),
  });
  return (
    <Screen title={g.editTitle} subtitle={p.student} narrow>
      <Section>
        <RowField autoComplete="off" maxLength={120} {...text('fullName', c.fullName)} />
        <RowField type="tel" inputMode="tel" {...text('phone', g.phone)} />
        <RowField
          label={c.birthDate}
          type="date"
          max={today}
          value={form.birthDate}
          onChange={(e) => onForm({ ...form, birthDate: e.target.value })}
        />
      </Section>
      <Pills
        title={c.gender}
        value={form.gender}
        options={GENDERS.map((x) => ({ value: x, label: c.genders[x] }))}
        onChange={(gender) => onForm({ ...form, gender })}
      />
      <Section>
        <RowField maxLength={20} placeholder={g.optional} {...text('grade', g.grade)} />
        <RowField maxLength={120} placeholder={g.optional} {...text('school', g.school)} />
      </Section>
      <Pills
        title={c.source}
        value={form.source}
        options={ACQUISITION_SOURCES.map((x) => ({ value: x, label: t.leads.sources[x] }))}
        onChange={(source) => onForm({ ...form, source })}
      />
      <Section>
        <RowField maxLength={2000} placeholder={g.optional} {...text('notes', c.notes)} />
      </Section>
      {p.telegram.linked && <TelegramSection {...p.telegram} />}
    </Screen>
  );
}
