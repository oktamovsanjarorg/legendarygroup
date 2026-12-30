import { formatMoney, miniappMessages as t } from '@lg/i18n';
import { Section, useMainButton } from '@lg/ui-tg';
import type { FirstMonth } from '../../data/first-month.js';
import type { TitulCode } from '../../data/titul-code.js';
import { FirstMonthChoice } from './first-month-choice.js';
import { Screen } from './form-kit.js';
import { type GroupOption, GroupRadio } from './group-radio.js';
import { quoteText } from './new-student.js';
import { StartDateRow } from './start-date-row.js';
import { TitulCodeRow } from './titul-code-row.js';

const c = t.staffEnroll;

export interface EnrollForm {
  /** Bo'sh — tanlanmagan. */
  groupId: string;
  startDate: string;
}

/** «Qoʻshish · 150 000 soʻm» — faqat xodim summani tanlayotgan boʻlsa. */
function saveText(m: FirstMonth | undefined): string {
  const q = m?.quote;
  if (!q?.askFullMonth) return c.save;
  return `${c.save} · ${formatMoney(BigInt(m?.full ? q.monthlyPrice : q.amount))}`;
}

interface EnrollProps {
  student: string;
  groups: readonly GroupOption[];
  today: string;
  saving: boolean;
  form: EnrollForm;
  onForm: (f: EnrollForm) => void;
  firstMonth?: FirstMonth;
  titul?: { view: TitulCode | null; blocked: boolean };
  onSave: () => void;
}

/** Guruh tanlangach: titul kodi, kelgan sana va shu oy uchun toʻlov. */
function Details(p: EnrollProps) {
  const quote = p.firstMonth?.quote;
  return (
    <>
      <Section footer={quote && !quote.askFullMonth ? quoteText(quote) : undefined}>
        {p.titul?.view && <TitulCodeRow {...p.titul.view} />}
        <StartDateRow
          label={t.studentGroup.startDate}
          value={p.form.startDate}
          today={p.today}
          onPick={(startDate) => p.onForm({ ...p.form, startDate })}
        />
      </Section>
      {quote?.askFullMonth && p.firstMonth && <FirstMonthChoice {...p.firstMonth} quote={quote} />}
    </>
  );
}

/** Guruhga qoʻshish (FR-STU-3) — yana bitta guruh yoki qaytgan o'quvchi; titul kodi (T-554). */
export function EnrollView(p: EnrollProps) {
  const { groupId, startDate } = p.form;
  useMainButton({
    text: groupId === '' ? c.save : saveText(p.firstMonth),
    disabled: groupId === '' || startDate === '' || p.titul?.blocked === true,
    loading: p.saving,
    onClick: p.onSave,
  });
  return (
    <Screen title={c.title} subtitle={p.student} narrow>
      <GroupRadio
        title={c.group}
        empty={c.noGroups}
        groups={p.groups}
        value={groupId || null}
        onChange={(id) => p.onForm({ ...p.form, groupId: id })}
      />
      {groupId !== '' && <Details {...p} />}
    </Screen>
  );
}
