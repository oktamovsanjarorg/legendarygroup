import type { TransferPreview } from '@lg/contracts';
import { capitalize, miniappMessages as t, monthName } from '@lg/i18n';
import { ListItem, RowField, Section, ToneIcon, useMainButton } from '@lg/ui-tg';
import { CalendarDays, Wallet } from 'lucide-react';
import { useState } from 'react';
import { addDays } from '../../data/time.js';
import { Screen } from './form-kit.js';
import { type GroupOption, GroupRadio } from './group-radio.js';
import { sum } from './money-kit.js';
import { StartDateRow } from './start-date-row.js';

const c = t.staffEnroll;
const g = t.studentGroup;

export interface TransferChoice {
  toGroupId: string | null;
  date: string;
}

function Money({ v, from }: { v: TransferPreview; from: string }) {
  const month = (period: string) => capitalize(monthName(period));
  return (
    <Section title={g.money}>
      {v.kept && (
        <ListItem
          before={<ToneIcon icon={Wallet} tone="green" />}
          title={g.keptTitle.replace('{month}', month(v.kept.period))}
          subtitle={g.keptSub.replace('{group}', from)}
        />
      )}
      <ListItem
        before={<ToneIcon icon={CalendarDays} tone="blue" />}
        title={g.nextTitle
          .replace('{month}', month(v.next.period))
          .replace('{amount}', sum(BigInt(v.next.amount)))}
        subtitle={g.nextSub}
      />
    </Section>
  );
}

/** Koʻchirish: eski guruhda sana−1 gacha, yangisida sanadan (Q-103). */
export function TransferView(p: {
  student: string;
  fromGroup: string;
  minDate: string;
  today: string;
  groups: readonly GroupOption[];
  choice: TransferChoice;
  preview?: TransferPreview | undefined;
  saving: boolean;
  onChoice: (v: TransferChoice) => void;
  onSave: (v: { toGroupId: string; date: string; note: string | null }) => void;
}) {
  const { toGroupId, date } = p.choice;
  const [note, setNote] = useState('');
  const to = p.groups.find((x) => x.id === toGroupId);
  useMainButton({
    text: to ? g.moveTo.replace('{group}', to.name) : c.move,
    disabled: !to || date === '' || date <= p.minDate,
    loading: p.saving,
    onClick: () => to && p.onSave({ toGroupId: to.id, date, note: note.trim() || null }),
  });
  return (
    <Screen
      title={c.transferTitle}
      subtitle={`${p.student} · ${g.currentGroup.replace('{group}', p.fromGroup)}`}
      narrow
    >
      <GroupRadio
        title={g.whereTo}
        empty={c.noGroups}
        groups={p.groups}
        value={toGroupId}
        onChange={(id) => p.onChoice({ ...p.choice, toGroupId: id })}
      />
      <Section>
        <StartDateRow
          label={g.since}
          value={date}
          today={p.today}
          min={addDays(p.minDate, 1)}
          onPick={(d) => p.onChoice({ ...p.choice, date: d })}
        />
        <RowField
          label={g.note}
          placeholder={g.optional}
          maxLength={500}
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </Section>
      {to && p.preview && <Money v={p.preview} from={p.fromGroup} />}
    </Screen>
  );
}
