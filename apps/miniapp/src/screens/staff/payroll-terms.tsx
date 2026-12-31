import type { TeacherContract } from '@lg/contracts';
import { formatMoney, miniappMessages as t } from '@lg/i18n';
import {
  ListItem,
  RowValue,
  Section,
  StatusChip,
  ToneIcon,
  useMainButton,
  DeskButton,
  useWide,
} from '@lg/ui-tg';
import { Archive, Plus } from 'lucide-react';
import { useState } from 'react';
import {
  contractGroups,
  contractPay,
  contractState,
  contractTerms,
} from '../../data/staff-payroll.js';
import { EmptyRow, Screen } from './form-kit.js';
import { ConfirmSheet } from './kit.js';
import { PersonRow } from './person-row.js';
import { dayText, StartDateRow } from './start-date-row.js';

const c = t.staffContracts;
const TONE = { active: 'success', upcoming: 'info', ended: 'muted' } as const;

/** «1-oktabr 2026, muddatsiz» yoki «1-oktabr — 31-dekabr». */
const validity = (k: TeacherContract, today: string): string =>
  k.validTo
    ? c.period
        .replace('{from}', dayText(k.validFrom, today))
        .replace('{to}', dayText(k.validTo, today))
    : `${dayText(k.validFrom, today)}, ${c.openEnd}`;

/** MS-28b Shartnomalar (FR-SAL-1): amaldagisida belgi yoʻq — faqat boshqacha holatlar ajraladi. */
export function ContractsView(p: {
  items: readonly TeacherContract[];
  today: string;
  onOpen: (id: string) => void;
  onAdd: () => void;
}) {
  const wide = useWide();
  useMainButton({ text: c.add, visible: !wide, onClick: p.onAdd });
  const action = wide && (
    <DeskButton icon={Plus} onClick={p.onAdd}>
      {c.add}
    </DeskButton>
  );
  return (
    <Screen action={action} narrow title={c.title}>
      <Section>
        {p.items.length === 0 && <EmptyRow text={c.empty} />}
        {p.items.map((k) => {
          const state = contractState(k, p.today);
          return (
            <PersonRow
              key={k.id}
              name={k.teacherName ?? c.title}
              subtitle={[contractTerms(k), contractGroups(k)].filter(Boolean).join(' · ')}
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
