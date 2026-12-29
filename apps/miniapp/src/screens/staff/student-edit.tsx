import { ACQUISITION_SOURCES, GENDERS, type StudentDetail } from '@lg/contracts';
import { formatPhone, formatYmd, miniappMessages as t } from '@lg/i18n';
import {
  ListItem,
  Section,
  StatusChip,
  TextArea,
  TextField,
  ToneIcon,
  useMainButton,
} from '@lg/ui-tg';
import { Unlink } from 'lucide-react';
import { useState } from 'react';
import { type StudentForm, studentFormReady } from '../../data/staff-profile.js';
import { Fields, type InfoItem, Screen } from './form-kit.js';
import { ChoiceSection, ConfirmSheet } from './kit.js';

const c = t.staffProfile;
const h = t.studentHome;
const NONE = '';

const Cell = ({ label, value }: InfoItem) => (
  <div className="flex min-w-0 flex-col">
    <dd className="leading-snug font-semibold break-words text-text">{value}</dd>
    <dt className="order-1 text-sm text-text-muted">{label}</dt>
  </div>
);

const filled = (items: readonly InfoItem[]) => items.filter((i) => Boolean(i.value));

/** Kartadagi shaxsiy maʼlumotlar: qisqasi ikki ustunda, uzuni toʻliq qatorda; boʻshi chiqmaydi. */
export function StudentInfo({ s }: { s: StudentDetail }) {
  const short = filled([
    { label: h.phone, value: s.phone && formatPhone(s.phone) },
    { label: c.gender, value: s.gender && c.genders[s.gender] },
    { label: c.birthDate, value: s.birthDate && formatYmd(s.birthDate) },
    { label: c.grade, value: s.grade },
  ]);
  const long = filled([
    { label: c.school, value: s.school },
    { label: c.source, value: s.source && t.leads.sources[s.source] },
    { label: c.notes, value: s.notes },
  ]);
  if (short.length + long.length === 0) return null;
  return (
    <Section title={h.info}>
      <li className="p-3.5">
        <dl className="flex flex-col gap-3.5">
          {short.length > 0 && (
            <div className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-3.5 min-[375px]:grid-cols-[1.2fr_1fr]">
              {short.map((i) => (
                <Cell key={i.label} {...i} />
              ))}
            </div>
          )}
          {long.map((i) => (
            <Cell key={i.label} {...i} />
          ))}
        </dl>
      </li>
    </Section>
  );
}

/** Oʻquvchining oʻz Telegrami: notoʻgʻri hisob ulanib qolsa — uziladi (T-126, D6). */
function TelegramSection(p: { linked: boolean; busy: boolean; onUnlink: () => void }) {
  const [ask, setAsk] = useState(false);
  return (
    <Section>
      <ListItem
        title={h.telegram}
        after={
          <StatusChip tone={p.linked ? 'success' : 'muted'}>
            {p.linked ? h.telegramOn : h.telegramOff}
          </StatusChip>
        }
      />
      {p.linked && (
        <ListItem
          before={<ToneIcon icon={Unlink} tone="red" />}
          title={<span className="text-danger">{h.unlink}</span>}
          disabled={p.busy}
          onClick={() => setAsk(true)}
        />
      )}
      {ask && (
        <li>
          <ConfirmSheet
            open
            danger
            title={h.unlinkTitle}
            action={h.unlink}
            onClose={() => setAsk(false)}
            onConfirm={p.onUnlink}
          >
            <p className="px-4 pb-3 text-sm text-text-muted">{h.unlinkText}</p>
          </ConfirmSheet>
        </li>
      )}
    </Section>
  );
}

function EditChoices(p: { form: StudentForm; onForm: (f: StudentForm) => void }) {
  const { form, onForm } = p;
  return (
    <>
      <ChoiceSection
        title={c.gender}
        value={form.gender ?? NONE}
        options={[
          { value: NONE, label: c.notSet },
          ...GENDERS.map((g) => ({ value: g, label: c.genders[g] })),
        ]}
        onChange={(v) => onForm({ ...form, gender: v === NONE ? null : v })}
      />
      <ChoiceSection
        title={c.source}
        value={form.source ?? NONE}
        options={[
          { value: NONE, label: c.notSet },
          ...ACQUISITION_SOURCES.map((s) => ({ value: s, label: t.leads.sources[s] })),
        ]}
        onChange={(v) => onForm({ ...form, source: v === NONE ? null : v })}
      />
    </>
  );
}

type TextKey = 'fullName' | 'phone' | 'school' | 'grade';

/** Shaxsiy ma'lumotlar tahriri (FR-STU-1). */
export function StudentEditView(p: {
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
  const text = (key: TextKey) => ({
    label: c[key],
    value: form[key],
    onChange: (e: { target: { value: string } }) => onForm({ ...form, [key]: e.target.value }),
  });
  return (
    <Screen title={c.edit}>
      <Fields>
        <TextField autoComplete="off" maxLength={120} {...text('fullName')} />
        <TextField type="tel" inputMode="tel" {...text('phone')} />
        <TextField
          label={c.birthDate}
          type="date"
          max={today}
          value={form.birthDate}
          onChange={(e) => onForm({ ...form, birthDate: e.target.value })}
        />
        <TextField maxLength={120} {...text('school')} />
        <TextField maxLength={20} {...text('grade')} />
      </Fields>
      <EditChoices form={form} onForm={onForm} />
      <Fields>
        <TextArea
          label={c.notes}
          rows={3}
          maxLength={2000}
          value={form.notes}
          onChange={(e) => onForm({ ...form, notes: e.target.value })}
        />
      </Fields>
      <TelegramSection {...p.telegram} />
    </Screen>
  );
}
