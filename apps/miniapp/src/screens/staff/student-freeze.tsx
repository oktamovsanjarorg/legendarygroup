import type { FreezePreview } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import {
  DatePicker,
  ListItem,
  RowField,
  RowValue,
  Section,
  ToneIcon,
  useMainButton,
} from '@lg/ui-tg';
import { Snowflake } from 'lucide-react';
import { useState } from 'react';
import { dayText } from '../../data/day-text.js';
import { addDays } from '../../data/time.js';
import { Screen } from './form-kit.js';

const c = t.staffEnroll;
const g = t.studentGroup;
/** Server qoidasi (FR-STU-4): 14 kundan qisqa muzlatish qabul qilinmaydi. */
const MIN_DAYS = 14;

export interface FreezeRange {
  from: string;
  /** Boʻsh — hali tanlanmagan. */
  to: string;
}

type Edge = keyof FreezeRange;

function EdgeRow(p: { label: string; value: string; active: boolean; onPick: () => void }) {
  return (
    <li>
      <button type="button" onClick={p.onPick} className="w-full text-left active:bg-surface">
        <RowValue
          label={p.label}
          value={p.value}
          after={
            p.active ? undefined : (
              <span className="text-[15px] font-semibold text-link">{g.change}</span>
            )
          }
        />
      </button>
    </li>
  );
}

const Lessons = ({ v }: { v: FreezePreview }) => (
  <Section>
    <ListItem
      before={<ToneIcon icon={Snowflake} tone="teal" />}
      title={v.lessons === null ? g.lessonsUnknown : g.lessons.replace('{n}', String(v.lessons))}
      subtitle={g.lessFee}
    />
  </Section>
);

function Edges(p: {
  range: FreezeRange;
  today: string;
  edge: Edge;
  short: boolean;
  onEdge: (e: Edge) => void;
}) {
  const { from, to } = p.range;
  return (
    <Section footer={p.short ? g.minDays : undefined}>
      <EdgeRow
        label={g.since}
        value={dayText(from, p.today)}
        active={p.edge === 'from'}
        onPick={() => p.onEdge('from')}
      />
      <EdgeRow
        label={g.until}
        value={to ? dayText(to, p.today) : '—'}
        active={p.edge === 'to'}
        onPick={() => p.onEdge('to')}
      />
    </Section>
  );
}

/** Muzlatish (BR-9): kalendarda davr, sabab va qoldiriladigan darslar. */
export function FreezeView(p: {
  student: string;
  group: string;
  minDate: string;
  today: string;
  range: FreezeRange;
  preview?: FreezePreview | undefined;
  saving: boolean;
  onRange: (v: FreezeRange) => void;
  onSave: (v: { from: string; to: string; reason: string }) => void;
}) {
  const { from, to } = p.range;
  const [edge, setEdge] = useState<Edge>('from');
  const [reason, setReason] = useState('');
  const long = to !== '' && to >= addDays(from, MIN_DAYS - 1);
  useMainButton({
    text: long ? g.freezeUntil.replace('{date}', dayText(to, to)) : c.freezeSave,
    disabled: !long || reason.trim().length < 3,
    loading: p.saving,
    onClick: () => p.onSave({ from, to, reason: reason.trim() }),
  });
  const pick = (ymd: string) => {
    if (edge === 'to') return p.onRange({ from, to: ymd });
    p.onRange({ from: ymd, to: to >= ymd ? to : '' });
    setEdge('to');
  };
  return (
    <Screen title={c.freezeTitle} subtitle={`${p.student} · ${p.group}`} narrow>
      <DatePicker
        value={edge === 'from' || to === '' ? from : to}
        mark={edge === 'to' ? from : undefined}
        min={edge === 'from' ? p.minDate : from}
        max={addDays(p.today, 365)}
        onChange={pick}
      />
      <Edges
        range={p.range}
        today={p.today}
        edge={edge}
        short={to !== '' && !long}
        onEdge={setEdge}
      />
      <Section>
        <RowField
          label={g.reason}
          maxLength={500}
          autoComplete="off"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
      </Section>
      {long && p.preview && <Lessons v={p.preview} />}
    </Screen>
  );
}
