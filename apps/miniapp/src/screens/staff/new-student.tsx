import type { FirstMonthQuote, GroupListItem } from '@lg/contracts';
import { formatMoney, formatPeriod, miniappMessages as t } from '@lg/i18n';
import { ListItem, Section, TextField, useMainButton } from '@lg/ui-tg';
import { Check, ChevronDown } from 'lucide-react';
import { useState } from 'react';
import { type NewStudentForm, newStudentValid } from '../../data/staff-new.js';

const c = t.staffNew;
const m = t.staffNewForm;

export interface NewStudentViewProps {
  today: string;
  groups: readonly (Pick<GroupListItem, 'id' | 'name' | 'course'> &
    Partial<Pick<GroupListItem, 'mainTeacher'>>)[];
  form: NewStudentForm;
  saving: boolean;
  onForm: (f: NewStudentForm) => void;
  onSave: () => void;
  /** Lidni aylantirish (T-133): guruh ixtiyoriy, boshqa sarlavha. */
  title?: string;
  saveText?: string;
  groupTitle?: string;
  /** BR-3: tanlangan guruh va sana bo'yicha birinchi oy (T-134). */
  quote?: FirstMonthQuote | null;
  /** 45-band: bazada xuddi shu oʻquvchi bor — ism/telefon ostida taklif. */
  notice?: React.ReactNode;
}

/** Yopiq oy (BR-39) — 0, lekin darslar qolgan. */
const quoteTemplate = (q: FirstMonthQuote) => {
  if (q.amount === q.monthlyPrice) return c.firstMonthFull;
  return q.amount === '0' && q.lessonsLeft > 0 ? c.firstMonthClosed : c.firstMonth;
};

export const quoteText = (q: FirstMonthQuote) =>
  quoteTemplate(q)
    .replace('{month}', formatPeriod(q.period))
    .replace('{sum}', formatMoney(BigInt(q.amount)))
    .replace('{left}', String(q.lessonsLeft))
    .replace('{total}', String(q.lessonsTotal));

/** Guruh ostidagi qator: kurs (guruh nomini takrorlamasa) va ustoz. */
export const groupInfo = (g: NewStudentViewProps['groups'][number]) =>
  [g.course.name !== g.name ? g.course.name : '', g.mainTeacher?.fullName ?? '']
    .filter(Boolean)
    .join(' · ') || undefined;

type Field = (key: keyof NewStudentForm) => {
  value: string;
  onChange: (e: { target: { value: string } }) => void;
};

/** «Batafsil maʼlumot»: ixtiyoriy maydonlar — bosilsa ochiladi (toʻldirilgan boʻlsa — ochiq). */
function MoreFields(p: { form: NewStudentForm; today: string; field: Field }) {
  const filled =
    p.form.birthDate !== '' || p.form.guardianName !== '' || p.form.guardianPhone !== '';
  const [open, setOpen] = useState(filled);
  return (
    <Section>
      <li>
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className="flex min-h-12 w-full items-center gap-3 px-4 py-2 text-left active:bg-surface"
        >
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-base text-link">{m.more}</span>
            <span className="text-sm text-text-muted">{m.moreHint}</span>
          </span>
          <ChevronDown
            className={`size-5 shrink-0 text-text-muted transition-transform ${open ? 'rotate-180' : ''}`}
            aria-hidden
          />
        </button>
      </li>
      {open && (
        <li className="flex flex-col gap-4 border-t border-border px-4 pt-3 pb-4">
          <TextField label={c.birthDate} type="date" max={p.today} {...p.field('birthDate')} />
          <TextField label={c.guardianName} autoComplete="off" {...p.field('guardianName')} />
          <TextField
            label={c.guardianPhone}
            type="tel"
            inputMode="tel"
            placeholder={m.phonePlaceholder}
            {...p.field('guardianPhone')}
          />
        </li>
      )}
    </Section>
  );
}

function GroupPicker(p: {
  groups: NewStudentViewProps['groups'];
  title: string;
  value: string;
  onPick: (id: string) => void;
}) {
  const { groups, value, onPick } = p;
  return (
    <Section title={p.title}>
      {groups.length === 0 ? (
        <li className="px-4 py-3 text-sm text-text-muted">{c.noGroups}</li>
      ) : (
        groups.map((g) => (
          <ListItem
            key={g.id}
            title={
              <span className={value === g.id ? 'font-semibold text-link' : ''}>{g.name}</span>
            }
            subtitle={groupInfo(g)}
            after={
              value === g.id ? (
                <Check className="size-5 text-primary" aria-label={c.selected} />
              ) : undefined
            }
            onClick={() => onPick(g.id)}
          />
        ))
      )}
    </Section>
  );
}

/**
 * MS-04a Yangi oʻquvchi (T-226, Q-132): ism-familiya + telefon; guruh ixtiyoriy (bosilsa —
 * tanlanadi, qayta bosilsa — olib tashlanadi). Ota-ona — kartadagi havola orqali.
 */
export function NewStudentView(p: NewStudentViewProps) {
  const { today, groups, form, saving, onForm, onSave } = p;
  useMainButton({
    text: p.saveText ?? c.save,
    onClick: onSave,
    loading: saving,
    visible: newStudentValid(form, today),
  });
  const field: Field = (key) => ({
    value: form[key],
    onChange: (e: { target: { value: string } }) => onForm({ ...form, [key]: e.target.value }),
  });
  return (
    <main className="flex flex-col gap-4 p-2 pt-3 pb-6">
      <h1 className="px-2 text-xl font-semibold text-text">{p.title ?? c.title}</h1>
      <Section>
        <li className="flex flex-col gap-4 px-4 pt-3 pb-4">
          <TextField
            label={c.fullName}
            autoComplete="off"
            placeholder={m.fullNamePlaceholder}
            {...field('fullName')}
          />
          <TextField
            label={c.phone}
            type="tel"
            inputMode="tel"
            placeholder={m.phonePlaceholder}
            {...field('phone')}
          />
        </li>
      </Section>
      {p.notice}
      <MoreFields form={form} today={today} field={field} />
      <GroupPicker
        title={p.groupTitle ?? c.group}
        groups={groups}
        value={form.groupId}
        onPick={(id) => onForm({ ...form, groupId: id === form.groupId ? '' : id })}
      />
      {form.groupId !== '' && (
        <Section footer={p.quote ? `${quoteText(p.quote)} ${c.startHint}` : c.startHint}>
          <li className="px-4 py-3">
            <TextField label={c.startDate} type="date" max={today} {...field('startDate')} />
          </li>
        </Section>
      )}
      <p className="px-4 text-sm text-text-muted">{c.guardianHint}</p>
    </main>
  );
}
