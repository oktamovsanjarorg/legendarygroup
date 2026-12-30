import type { FirstMonthQuote, GroupListItem } from '@lg/contracts';
import { formatMoney, formatPeriod, miniappMessages as t } from '@lg/i18n';
import {
  PillChoice,
  RowField,
  Section,
  SectionTitle,
  ToneIcon,
  useHaptic,
  useClosingConfirmation,
  useMainButton,
} from '@lg/ui-tg';
import { ChevronDown, Plus } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { FirstMonth } from '../../data/first-month.js';
import {
  type NewStudentForm,
  type NewStudentProblems,
  newStudentProblems,
} from '../../data/staff-new.js';
import type { TitulCode } from '../../data/titul-code.js';
import { FirstMonthChoice } from './first-month-choice.js';
import { StartDateRow } from './start-date-row.js';
import { TitulCodeRow } from './titul-code-row.js';

const c = t.staffNew;
const m = t.staffNewForm;

export interface NewStudentViewProps {
  today: string;
  groups: readonly (Pick<GroupListItem, 'id' | 'name' | 'course'> &
    Partial<Pick<GroupListItem, 'mainTeacher'>>)[];
  form: NewStudentForm;
  saving: boolean;
  /** Qoʻshildi, ustida QR oynasi ochiq — «Qoʻshish» tugmasi yashirinadi. */
  done?: boolean;
  onForm: (f: NewStudentForm) => void;
  onSave: () => void;
  /** Lidni aylantirish (T-133): guruh ixtiyoriy, boshqa sarlavha. */
  title?: string;
  saveText?: string;
  groupTitle?: string;
  /** BR-3: tanlangan guruh va sana bo'yicha birinchi oy (T-134) va T-532 tanlovi. */
  firstMonth?: FirstMonth;
  /** T-554: titul kodi — guruh tanlangach; `blocked` — band yoki notoʻgʻri. */
  titul?: { view: TitulCode | null; blocked: boolean };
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

/** Tanlangan guruh ostidagi izoh: kurs (guruh nomini takrorlamasa) va ustoz. */
export const groupInfo = (g: NewStudentViewProps['groups'][number]) =>
  [g.course.name !== g.name ? g.course.name : '', g.mainTeacher?.fullName ?? '']
    .filter(Boolean)
    .join(' · ') || undefined;

type Field = (key: keyof NewStudentForm) => {
  value: string;
  error: string | null;
  onChange: (e: { target: { value: string } }) => void;
};

/** «Batafsil»: ixtiyoriy maydonlar — bosilsa ochiladi (toʻldirilgan boʻlsa — ochiq). */
function MoreFields(p: { form: NewStudentForm; today: string; field: Field; broken: boolean }) {
  const filled =
    p.form.birthDate !== '' || p.form.guardianName !== '' || p.form.guardianPhone !== '';
  const [opened, setOpen] = useState(filled);
  // Ichidagi maydonda xato boʻlsa — yopiq qolmaydi (sababi koʻrinsin).
  const open = opened || p.broken;
  return (
    <Section>
      <li>
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className="flex min-h-14 w-full items-center gap-3 px-3.5 py-2 text-left hover:bg-surface active:bg-surface"
        >
          <ToneIcon icon={Plus} tone="slate" />
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-base font-semibold text-text">{m.more}</span>
            <span className="text-sm text-text-muted">{m.moreHint}</span>
          </span>
          <ChevronDown
            className={`size-5 shrink-0 text-text-muted/70 transition-transform ${open ? 'rotate-180' : '-rotate-90'}`}
            aria-hidden
          />
        </button>
      </li>
      {open && (
        <>
          <RowField label={c.birthDate} type="date" max={p.today} {...p.field('birthDate')} />
          <RowField label={c.guardianName} autoComplete="off" {...p.field('guardianName')} />
          <RowField
            label={c.guardianPhone}
            type="tel"
            inputMode="tel"
            placeholder={m.phonePlaceholder}
            {...p.field('guardianPhone')}
          />
        </>
      )}
    </Section>
  );
}

/** Guruhlar — tugmachalar; tanlangani ostida kursi va ustozi. */
export function GroupPicker(p: {
  groups: NewStudentViewProps['groups'];
  title?: string;
  note?: string;
  empty?: string;
  value: string;
  onPick: (id: string) => void;
}) {
  const title = p.title ?? c.group;
  const picked = p.groups.find((g) => g.id === p.value);
  const info = picked && groupInfo(picked);
  return (
    <section className="flex flex-col gap-2">
      <SectionTitle note={p.groups.length > 0 ? p.note : undefined}>{title}</SectionTitle>
      {p.groups.length === 0 ? (
        <p className="px-1 text-sm text-text-muted">{p.empty ?? c.noGroups}</p>
      ) : (
        <PillChoice
          label={title}
          value={p.value || null}
          options={p.groups.map((g) => ({ value: g.id, label: g.name }))}
          onChange={(id) => p.onPick(id ?? '')}
        />
      )}
      {info && <p className="px-1 text-sm text-text-muted">{info}</p>}
    </section>
  );
}

/** Guruh tanlangach: titul kodi, kelgan sana va shu oy uchun toʻlov (T-532) yoki izohi. */
export function GroupDetails(p: {
  today: string;
  startDate: string;
  dateError?: string | null;
  onDate: (ymd: string) => void;
  dateLabel?: string;
  maxDate?: string;
  /** Sana ostidagi izoh. */
  hint: string;
  titul: TitulCode | null | undefined;
  firstMonth?: FirstMonth | undefined;
}) {
  const quote = p.firstMonth?.quote;
  const ask = quote?.askFullMonth === true;
  const hint = quote ? `${quoteText(quote)} ${p.hint}` : p.hint;
  return (
    <>
      <Section footer={ask ? undefined : hint}>
        {p.titul && <TitulCodeRow {...p.titul} />}
        <StartDateRow
          label={p.dateLabel}
          value={p.startDate}
          today={p.today}
          max={p.maxDate}
          error={p.dateError}
          onPick={p.onDate}
        />
      </Section>
      {ask && p.firstMonth && <FirstMonthChoice {...p.firstMonth} quote={quote} />}
    </>
  );
}

/** Birinchi xato maydonga olib boradi (klaviatura shu maydonda ochiladi). */
function useFocusProblem(tried: number) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    if (tried > 0) ref.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [tried]);
  return ref;
}

/**
 * «Qoʻshish» doim koʻrinadi (T-527): toʻliq boʻlmasa saqlamaydi, nima yetishmasligini maydon
 * ostida aytadi. Ilgari tugma sababsiz yoʻq boʻlib turardi.
 */
function useSubmit(p: NewStudentViewProps) {
  const [tried, setTried] = useState(0);
  const haptic = useHaptic();
  const problems = newStudentProblems(p.form, p.today);
  const ready = Object.keys(problems).length === 0 && !p.titul?.blocked;
  useMainButton({
    text: p.saveText ?? c.save,
    onClick: () => {
      if (ready) return p.onSave();
      haptic.error();
      setTried((n) => n + 1);
    },
    loading: p.saving,
    visible: !p.done,
  });
  const shown: NewStudentProblems = tried > 0 ? problems : {};
  return { shown, ref: useFocusProblem(tried) };
}

const TYPED = ['fullName', 'phone', 'birthDate', 'guardianName', 'guardianPhone'] as const;

/** Yozilgan, hali saqlanmagan maʼlumot: chiqishdan oldin soʻraladi (T-578). */
function useUnsaved({ form, done }: NewStudentViewProps) {
  const [first] = useState(form);
  useClosingConfirmation(!done && TYPED.some((k) => form[k].trim() !== '' && form[k] !== first[k]));
}

const Person = ({ field }: { field: Field }) => (
  <Section>
    <RowField
      label={c.fullName}
      autoComplete="off"
      placeholder={m.fullNamePlaceholder}
      {...field('fullName')}
    />
    <RowField
      label={c.phone}
      type="tel"
      inputMode="tel"
      placeholder={m.phonePlaceholder}
      {...field('phone')}
    />
  </Section>
);

/** Joy yetsa — ikki ustun (chapda kim va qaysi guruh, oʻngda kodi va sanasi); telefonda — bitta. */
const COLUMNS =
  'grid grid-cols-[repeat(auto-fit,minmax(min(100%,340px),1fr))] items-start gap-4 desk:gap-5';

/**
 * MS-04a Yangi oʻquvchi (T-226, Q-132, T-554): ism-familiya + telefon; guruh ixtiyoriy (qayta
 * bosilsa — olib tashlanadi), tanlansa titul kodi oʻzi tayyor turadi.
 */
export function NewStudentView(p: NewStudentViewProps) {
  const { today, groups, form, onForm } = p;
  const { shown, ref } = useSubmit(p);
  useUnsaved(p);
  const field: Field = (key) => ({
    value: form[key],
    error: (key in shown && shown[key as keyof NewStudentProblems]) || null,
    onChange: (e: { target: { value: string } }) => onForm({ ...form, [key]: e.target.value }),
  });
  return (
    <main ref={ref} className="flex flex-col gap-4 px-3.5 pt-3 pb-6">
      <h1 className="px-1 text-2xl font-bold text-text">{p.title ?? c.title}</h1>
      <div className={COLUMNS}>
        <div className="flex min-w-0 flex-col gap-4">
          <Person field={field} />
          {p.notice}
          <GroupPicker
            title={p.groupTitle}
            note={c.groupNote}
            groups={groups}
            value={form.groupId}
            onPick={(groupId) => onForm({ ...form, groupId })}
          />
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          {form.groupId !== '' && (
            <GroupDetails
              today={today}
              startDate={form.startDate}
              dateError={field('startDate').error}
              onDate={(startDate) => onForm({ ...form, startDate })}
              maxDate={today}
              hint={c.startHint}
              titul={p.titul?.view}
              firstMonth={p.firstMonth}
            />
          )}
          <MoreFields
            form={form}
            today={today}
            field={field}
            broken={!!(shown.birthDate ?? shown.guardianPhone)}
          />
        </div>
      </div>
    </main>
  );
}
