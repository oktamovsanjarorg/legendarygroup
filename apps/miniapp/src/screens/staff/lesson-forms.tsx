import { miniappMessages as t } from '@lg/i18n';
import { Avatar, RowField, Section, Segmented, useMainButton } from '@lg/ui-tg';
import { type ReactNode, useState } from 'react';
import { type LessonWhen, whenReady } from '../../data/staff-calendar.js';
import { dayLabel } from './calendar-week.js';
import { Pair, Screen } from './form-kit.js';
import { DayCard, PillSection, RadioRows, TimeCards } from './pick-kit.js';
import { StartDateRow } from './start-date-row.js';

const c = t.staffCalendar;
const DEFAULT = '';

interface Option {
  id: string;
  name: string;
}

function RoomPills(p: {
  value: string | null | undefined;
  rooms: readonly Option[];
  onChange: (roomId: string | undefined) => void;
}) {
  return (
    <PillSection
      title={c.room}
      value={p.value ?? DEFAULT}
      options={[
        { value: DEFAULT, label: c.ownRoom },
        ...p.rooms.map((x) => ({ value: x.id, label: x.name })),
      ]}
      onChange={(v) => p.onChange(v || undefined)}
    />
  );
}

const Times = ({
  value: w,
  onChange,
}: {
  value: LessonWhen;
  onChange: (w: LessonWhen) => void;
}) => (
  <TimeCards
    start={w.startTime}
    end={w.endTime}
    onStart={(startTime) => onChange({ ...w, startTime })}
    onEnd={(endTime) => onChange({ ...w, endTime })}
  />
);

/** Boshqa kunga koʻchirish yoki oʻrniga dars: kalendar, vaqt, xona. */
export function LessonWhenView(p: {
  mode: 'move' | 'makeup';
  subtitle: string;
  initial: LessonWhen;
  today: string;
  rooms: readonly Option[];
  saving: boolean;
  onSave: (w: LessonWhen, reason: string | null) => void;
}) {
  const [when, setWhen] = useState(p.initial);
  const [reason, setReason] = useState('');
  const note = reason.trim();
  const move = p.mode === 'move';
  useMainButton({
    text: (move ? c.moveTo : c.makeupTo)
      .replace('{day}', dayLabel(when.date))
      .replace('{time}', when.startTime),
    disabled: !whenReady(when, p.today) || (note !== '' && note.length < 3),
    loading: p.saving,
    onClick: () => p.onSave(when, note || null),
  });
  return (
    <Screen title={move ? c.move : c.makeupTitle} subtitle={p.subtitle}>
      <Pair
        left={
          <DayCard
            value={when.date}
            min={p.today}
            onChange={(date) => setWhen({ ...when, date })}
          />
        }
        right={
          <>
            <Times value={when} onChange={setWhen} />
            <RoomPills
              value={when.roomId}
              rooms={p.rooms}
              onChange={(roomId) => setWhen({ ...when, roomId })}
            />
            {move && (
              <Section>
                <RowField
                  label={c.reasonLabel}
                  placeholder={c.notRequired}
                  maxLength={300}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                />
              </Section>
            )}
          </>
        }
      />
    </Screen>
  );
}

/** Qo'shimcha dars (guruhning jadvalidan tashqari). */
export function ExtraLessonView(p: {
  groups: readonly Option[];
  rooms: readonly Option[];
  initial: LessonWhen;
  today: string;
  saving: boolean;
  onSave: (v: LessonWhen & { groupId: string; topic: string | null }) => void;
}) {
  const [when, setWhen] = useState(p.initial);
  const [groupId, setGroupId] = useState<string | null>(null);
  const [topic, setTopic] = useState('');
  useMainButton({
    text: c.addLesson,
    disabled: groupId === null || !whenReady(when, p.today),
    loading: p.saving,
    onClick: () => groupId && p.onSave({ ...when, groupId, topic: topic.trim() || null }),
  });
  return (
    <Screen title={c.extra} narrow>
      <PillSection
        title={c.group}
        value={groupId}
        options={p.groups.map((g) => ({ value: g.id, label: g.name }))}
        onChange={setGroupId}
      />
      <Section>
        <StartDateRow
          label={c.date}
          value={when.date}
          today={p.today}
          min={p.today}
          onPick={(date) => date && setWhen({ ...when, date })}
        />
      </Section>
      <Times value={when} onChange={setWhen} />
      <RoomPills
        value={when.roomId}
        rooms={p.rooms}
        onChange={(roomId) => setWhen({ ...when, roomId })}
      />
      <Section>
        <RowField
          label={c.topicLabel}
          placeholder={c.notRequired}
          maxLength={200}
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
        />
      </Section>
    </Screen>
  );
}

type Part = 'teacher' | 'room';

export interface LessonReplaceProps {
  subtitle: string;
  teachers: readonly Option[];
  rooms: readonly Option[];
  /** Guruhning asosiy ustozi: uni tanlash — oʻrinbosarsiz dars. */
  ownTeacherId: string | null;
  teacherId: string | null;
  roomId: string | null;
  saving: boolean;
  onSave: (patch: { teacherId?: string | null; roomId?: string | null }) => void;
}

const person = (x: Option, hint?: string, value = x.id) => ({
  value,
  title: x.name,
  hint,
  before: <Avatar name={x.name} colorKey={x.id} />,
});

/** Avval guruhning oʻz ustozi, keyin qolganlar. */
function teacherOptions(p: LessonReplaceProps) {
  const own = p.teachers.find((x) => x.id === p.ownTeacherId);
  return [
    own
      ? person(own, c.ownTeacher, DEFAULT)
      : { value: DEFAULT, title: c.defaultTeacher, before: undefined, hint: undefined },
    ...p.teachers.filter((x) => x !== own).map((x) => person(x)),
  ];
}

/** Shu dars uchun o'rinbosar ustoz va boshqa xona (FR-ORG-6). */
export function LessonReplaceView(p: LessonReplaceProps) {
  const [part, setPart] = useState<Part>('teacher');
  const [teacherId, setTeacher] = useState(p.teacherId);
  const [roomId, setRoom] = useState(p.roomId);
  const patch = {
    ...(teacherId === p.teacherId ? {} : { teacherId }),
    ...(roomId === p.roomId ? {} : { roomId }),
  };
  const picked = p.teachers.find((x) => x.id === (teacherId ?? p.ownTeacherId));
  useMainButton({
    text: 'teacherId' in patch && picked ? c.willTeach.replace('{name}', picked.name) : c.save,
    disabled: Object.keys(patch).length === 0,
    loading: p.saving,
    onClick: () => p.onSave(patch),
  });
  const list: ReactNode =
    part === 'teacher' ? (
      <RadioRows
        label={c.teacher}
        value={teacherId ?? DEFAULT}
        options={teacherOptions(p)}
        footer={c.onlyThis}
        onChange={(v) => setTeacher(v || null)}
      />
    ) : (
      <RadioRows
        label={c.room}
        value={roomId ?? DEFAULT}
        options={[
          { value: DEFAULT, title: c.ownRoom },
          ...p.rooms.map((x) => ({ value: x.id, title: x.name })),
        ]}
        onChange={(v) => setRoom(v || null)}
      />
    );
  return (
    <Screen title={c.substituteSet} subtitle={p.subtitle} narrow>
      <Segmented<Part>
        label={c.substituteSet}
        value={part}
        options={[
          { value: 'teacher', label: c.teacher },
          { value: 'room', label: c.room },
        ]}
        onChange={setPart}
      />
      {list}
    </Screen>
  );
}
