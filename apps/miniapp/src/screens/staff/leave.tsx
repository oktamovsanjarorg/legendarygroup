import { formatMoney, miniappMessages as t } from '@lg/i18n';
import {
  ListItem,
  PillChoice,
  RowField,
  Section,
  SectionTitle,
  ToneIcon,
  useMainButton,
} from '@lg/ui-tg';
import { Archive, CircleAlert } from 'lucide-react';
import { useState } from 'react';
import type { LeaveInput } from '../../data/staff-student.js';
import { Screen } from './form-kit.js';
import { type GroupOption, GroupRadio } from './group-radio.js';
import { ConfirmSheet } from './kit.js';
import { StartDateRow } from './start-date-row.js';

const l = t.staffLeave;
const g = t.studentGroup;
const REASONS = ['left', 'finished', 'mistake'] as const;
type Reason = (typeof REASONS)[number];

export interface LeaveViewProps {
  student: string;
  /** Hozirgi guruhlari; `value` — tanlangani (aʼzolik ID). */
  groups: readonly GroupOption[];
  enrollmentId: string;
  today: string;
  /** A'zolik boshlangan kun — undan oldingi sana qabul qilinmaydi (server ham tekshiradi). */
  minDate: string;
  debt: bigint;
  value: LeaveInput;
  saving: boolean;
  onGroup: (enrollmentId: string) => void;
  onChange: (v: LeaveInput) => void;
  /** `archive` — yagona guruh: chiqarish bilan arxivga ham (T-530). */
  onSave: (archive: boolean) => void;
  /** Q-96: xato yozilganni olib tashlash. */
  onRemove: () => void;
}

function Effects(p: { debt: bigint; archive: boolean; mistake: boolean }) {
  if (p.mistake) return <p className="px-1 text-sm text-text-muted">{l.removeText}</p>;
  if (p.debt <= 0n && !p.archive) return null;
  return (
    <Section>
      {p.debt > 0n && (
        <ListItem
          before={<ToneIcon icon={CircleAlert} tone="red" />}
          title={g.hasDebt.replace('{amount}', formatMoney(p.debt))}
          subtitle={g.staysDebtor}
        />
      )}
      {p.archive && (
        <ListItem
          before={<ToneIcon icon={Archive} tone="slate" />}
          title={g.archived}
          subtitle={g.comesBack}
        />
      )}
    </Section>
  );
}

function buttonText(mistake: boolean, archive: boolean): string {
  if (mistake) return g.removeMistake;
  return archive ? g.leaveArchive : l.save;
}

const Why = (p: { value: Reason; onChange: (r: Reason) => void }) => (
  <div className="flex flex-col gap-2">
    <SectionTitle>{g.why}</SectionTitle>
    <PillChoice
      label={g.why}
      value={p.value}
      options={REASONS.map((r) => ({
        value: r,
        label: r === 'mistake' ? g.mistake : l.reasons[r],
      }))}
      onChange={(r) => r && p.onChange(r)}
    />
  </div>
);

const ConfirmRemove = (p: { open: boolean; onClose: () => void; onConfirm: () => void }) => (
  <ConfirmSheet
    open={p.open}
    danger
    title={l.removeTitle}
    action={g.removeMistake}
    onClose={p.onClose}
    onConfirm={p.onConfirm}
  >
    <p className="px-4 pb-2 text-sm text-text-muted">{l.removeText}</p>
  </ConfirmSheet>
);

/** MS-05a «Ketdi» (T-144): guruh, oxirgi kun, sabab — nima boʻlishi oldindan yozilgan. */
export function LeaveView(p: LeaveViewProps) {
  const { value } = p;
  const [mistake, setMistake] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const only = p.groups.length === 1;
  const archive = !mistake && only && value.endDate <= p.today;
  const valid = mistake || (value.endDate !== '' && value.endDate >= p.minDate);
  useMainButton({
    text: buttonText(mistake, archive),
    danger: true,
    disabled: !valid,
    loading: p.saving,
    onClick: () => (mistake ? setConfirm(true) : p.onSave(archive)),
  });
  const reason: Reason = mistake ? 'mistake' : value.reason;
  return (
    <Screen title={t.studentGroup.title} subtitle={p.student} narrow>
      <GroupRadio
        title={g.fromWhich}
        groups={p.groups}
        value={p.enrollmentId}
        hint={only ? () => g.onlyGroup : undefined}
        onChange={p.onGroup}
      />
      {!mistake && (
        <Section>
          <StartDateRow
            label={g.lastDay}
            value={value.endDate}
            today={p.today}
            min={p.minDate}
            onPick={(endDate) => p.onChange({ ...value, endDate })}
          />
        </Section>
      )}
      <Why
        value={reason}
        onChange={(r) => {
          setMistake(r === 'mistake');
          if (r !== 'mistake') p.onChange({ ...value, reason: r });
        }}
      />
      {!mistake && (
        <Section>
          <RowField
            label={g.note}
            placeholder={g.optional}
            maxLength={500}
            value={value.note ?? ''}
            onChange={(e) =>
              p.onChange({ ...value, note: e.target.value.trim() === '' ? null : e.target.value })
            }
          />
        </Section>
      )}
      <Effects debt={p.debt} archive={archive} mistake={mistake} />
      <ConfirmRemove open={confirm} onClose={() => setConfirm(false)} onConfirm={p.onRemove} />
    </Screen>
  );
}
