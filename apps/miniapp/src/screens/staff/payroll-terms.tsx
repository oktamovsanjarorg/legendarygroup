import type { TeacherContract } from '@lg/contracts';
import { formatMoney, miniappMessages as t } from '@lg/i18n';
import { ListItem, RowValue, Section, StatusChip, ToneIcon, useMainButton } from '@lg/ui-tg';
import { Archive } from 'lucide-react';
import { useState } from 'react';
import { contractPay, contractState, contractTerms } from '../../data/staff-payroll.js';
import { EmptyRow, Screen } from './form-kit.js';
import { ConfirmSheet } from './kit.js';
import { PersonRow } from './person-row.js';
import { StartDateRow, startDateText } from './start-date-row.js';

const c = t.staffContracts;
const TONE = { active: 'success', upcoming: 'info', ended: 'muted' } as const;

/** «1-oktabr 2026, muddatsiz» yoki «1-oktabr — 31-dekabr». */
const validity = (k: TeacherContract, today: string): string =>
  k.validTo
    ? c.period
        .replace('{from}', startDateText(k.validFrom, today))
        .replace('{to}', startDateText(k.validTo, today))
    : `${startDateText(k.validFrom, today)}, ${c.openEnd}`;

/** MS-28b Shartnomalar (FR-SAL-1): amaldagisida belgi yoʻq — faqat boshqacha holatlar ajraladi. */
export function ContractsView(p: {
  items: readonly TeacherContract[];
  today: string;
  onOpen: (id: string) => void;
  onAdd: () => void;
}) {
  useMainButton({ text: c.add, onClick: p.onAdd });
  return (
    <Screen narrow title={c.title}>
      <Section>
        {p.items.length === 0 && <EmptyRow text={c.empty} />}
        {p.items.map((k) => {
          const state = contractState(k, p.today);
          return (
            <PersonRow
              key={k.id}
              name={k.teacherName ?? c.title}
              subtitle={[contractTerms(k), k.groupName ?? c.allGroups].join(' · ')}
              onOpen={() => p.onOpen(k.id)}
              end={state !== 'active' && <StatusChip tone={TONE[state]}>{c[state]}</StatusChip>}
            />
          );
        })}
      </Section>
    </Screen>
  );
}

function Terms({ k, today }: { k: TeacherContract; today: string }) {
  const rate = BigInt(k.perLessonRate);
  const rows = [
    { label: c.pay, value: contractPay(k) },
    { label: c.groups, value: k.groupName ?? c.all },
    { label: c.from, value: validity(k, today) },
    ...(rate > 0n ? [{ label: c.perLesson, value: formatMoney(rate) }] : []),
  ];
  return (
    <Section>
      {rows.map((r) => (
        <li key={r.label}>
          <RowValue label={r.label} value={r.value} />
        </li>
      ))}
    </Section>
  );
}

/** Shartnoma: oxirgi ish kunini belgilash yoki xato yozilganini olib tashlash. */
export function ContractView(p: {
  contract: TeacherContract;
  today: string;
  busy: boolean;
  onEnd: (validTo: string) => void;
  onRemove: () => void;
}) {
  const k = p.contract;
  const [confirm, setConfirm] = useState(false);
  const [date, setDate] = useState(k.validTo ?? '');
  const state = contractState(k, p.today);
  useMainButton({
    text: c.endAction,
    visible: date !== '' && date !== k.validTo,
    disabled: date < k.validFrom,
    loading: p.busy,
    onClick: () => p.onEnd(date),
  });
  return (
    <Screen
      narrow
      title={k.teacherName ?? c.title}
      subtitle={c.one}
      action={<StatusChip tone={TONE[state]}>{c[state]}</StatusChip>}
    >
      <Terms k={k} today={p.today} />
      <Section title={c.leaving} footer={c.endHint}>
        <StartDateRow
          label={c.lastDay}
          value={date}
          today={p.today}
          min={k.validFrom}
          empty={{ text: c.pick, action: c.pickAction }}
          onPick={setDate}
        />
      </Section>
      <Section>
        <ListItem
          before={<ToneIcon icon={Archive} tone="red" />}
          title={<span className="text-danger">{c.remove}</span>}
          subtitle={c.removeHint}
          chevron
          onClick={() => setConfirm(true)}
        />
      </Section>
      <ConfirmSheet
        open={confirm}
        title={c.removeTitle}
        action={c.removeAction}
        danger
        onClose={() => setConfirm(false)}
        onConfirm={p.onRemove}
      />
    </Screen>
  );
}
