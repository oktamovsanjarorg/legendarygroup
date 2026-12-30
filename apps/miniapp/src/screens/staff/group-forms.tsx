import type { SlotInput } from '@lg/contracts';
import { formatMoney, miniappMessages as t } from '@lg/i18n';
import { readMoney, RowField, Section, ListItem, ToneIcon, useMainButton } from '@lg/ui-tg';
import { CalendarDays } from 'lucide-react';
import { useState } from 'react';
import { type GroupForm, groupReady, scheduleText } from '../../data/staff-groups.js';
import { dayLabel } from './calendar-week.js';
import { Pair, Screen } from './form-kit.js';
import { PillSection } from './pick-kit.js';
import { SchedulePick, slotsReady } from './schedule-pick.js';
import { StartDateRow } from './start-date-row.js';

const c = t.staffGroups;
const NONE = '';
const OTHER = '+';

interface Option {
  id: string;
  name: string;
}

const choices = (list: readonly Option[], last: string) => [
  ...list.map((x) => ({ value: x.id, label: x.name })),
  { value: NONE, label: last },
];

export interface GroupFormViewProps {
  title: string;
  mode: 'create' | 'edit';
  /** Tahrirda: boshlanish sanasi faqat yig'ilayotgan guruhda. */
  startLocked: boolean;
  today: string;
  form: GroupForm;
  courses: readonly (Option & { defaultMonthlyPrice: string; lessonDurationMin: number })[];
  rooms: readonly (Option & { capacity: number })[];
  teachers: readonly Option[];
  /** Avval kiritilgan filiallar. */
  places?: readonly string[] | undefined;
  saving: boolean;
  onForm: (f: GroupForm) => void;
  onSave: () => void;
}

type Edit = Pick<GroupFormViewProps, 'form' | 'onForm'>;

/** Nomi, oylik narxi va oʻrinlar. */
function Basics({ form, onForm, edit }: Edit & { edit: boolean }) {
  return (
    <>
      <Section>
        <RowField
          label={c.name}
          autoComplete="off"
          value={form.name}
          onChange={(e) => onForm({ ...form, name: e.target.value })}
        />
      </Section>
      <div className="grid grid-cols-2 gap-2">
        <Section>
          <RowField
            label={c.monthlyPrice}
            inputMode="numeric"
            autoComplete="off"
            value={form.price === null ? '' : formatMoney(form.price, { withCurrency: false })}
            onChange={(e) => onForm({ ...form, price: readMoney(e.target.value, true) })}
          />
        </Section>
        <Section>
          <RowField
            label={c.mostStudents}
            inputMode="numeric"
            value={form.maxStudents}
            onChange={(e) => onForm({ ...form, maxStudents: e.target.value.replace(/\D/g, '') })}
          />
        </Section>
      </div>
      {edit && <p className="-mt-2 px-1 text-sm text-text-muted">{c.priceHint}</p>}
    </>
  );
}

function RoomChoice({ form, onForm, rooms }: Edit & Pick<GroupFormViewProps, 'rooms'>) {
  const size = Number(form.maxStudents) || 0;
  return (
    <PillSection
      title={c.room}
      value={form.roomId ?? NONE}
      options={choices(
        rooms.filter((r) => r.capacity >= size || r.id === form.roomId),
        c.noRoom,
      )}
      onChange={(v) => onForm({ ...form, roomId: v || null })}
    />
  );
}

/** Filial (ADR 0015): avvalgilaridan bir bosishda yoki yangisini yozish. */
function PlaceChoice({ form, onForm, places = [] }: Edit & { places?: readonly string[] }) {
  const [typing, setTyping] = useState(() => form.place !== '' && !places.includes(form.place));
  const free = typing || places.length === 0;
  return (
    <>
      {places.length > 0 && (
        <PillSection
          title={c.place}
          value={typing ? OTHER : form.place || null}
          options={[
            ...places.map((x) => ({ value: x, label: x })),
            { value: OTHER, label: c.otherPlace },
          ]}
          onChange={(v) => {
            setTyping(v === OTHER);
            onForm({ ...form, place: v === OTHER ? '' : v });
          }}
        />
      )}
      {free && (
        <Section>
          <RowField
            label={c.place}
            placeholder={c.placeHint}
            autoComplete="off"
            maxLength={60}
            value={form.place}
            onChange={(e) => onForm({ ...form, place: e.target.value })}
          />
        </Section>
      )}
    </>
  );
}

function Dates(p: GroupFormViewProps) {
  const { form, onForm } = p;
  return (
    <Section footer={p.startLocked ? c.startLocked : undefined}>
      {p.startLocked ? (
        <RowField label={c.startDate} type="date" disabled value={form.startDate} readOnly />
      ) : (
        <StartDateRow
          label={c.sinceWhen}
          value={form.startDate}
          today={p.today}
          onPick={(startDate) => startDate && onForm({ ...form, startDate })}
        />
      )}
      {p.mode === 'edit' && (
        <RowField
          label={c.endDate}
          type="date"
          min={form.startDate}
          value={form.endDate}
          onChange={(e) => onForm({ ...form, endDate: e.target.value })}
        />
      )}
    </Section>
  );
}

/** Kurs → narx va dars davomiyligi oʻzi olinadi. */
function CourseChoice({ form, onForm, courses }: GroupFormViewProps) {
  return (
    <PillSection
      title={c.course}
      value={form.courseId}
      options={courses.map((x) => ({ value: x.id, label: x.name }))}
      onChange={(courseId) => {
        const picked = courses.find((x) => x.id === courseId);
        onForm({ ...form, courseId, price: picked ? BigInt(picked.defaultMonthlyPrice) : null });
      }}
    />
  );
}

/** MS-20 Yangi guruh / «Nomi, narxi, xonasi» (T-149): hammasi bitta sahifada. */
export function GroupFormView(p: GroupFormViewProps) {
  const { form, onForm } = p;
  const create = p.mode === 'create';
  const course = p.courses.find((x) => x.id === form.courseId);
  useMainButton({
    text: create ? c.create : c.save,
    disabled: !groupReady(form) || !slotsReady(form.slots),
    loading: p.saving,
    onClick: p.onSave,
  });
  return (
    <Screen title={p.title} narrow={!create}>
      <Pair
        left={
          <>
            {create && <CourseChoice {...p} />}
            <Basics form={form} onForm={onForm} edit={!create} />
            {create && (
              <PillSection
                title={c.teacherTitle}
                value={form.teacherId ?? NONE}
                options={choices(p.teachers, c.later)}
                onChange={(v) => onForm({ ...form, teacherId: v || null })}
              />
            )}
          </>
        }
        right={
          <>
            {create && (
              <SchedulePick
                slots={form.slots}
                durationMin={course?.lessonDurationMin ?? 90}
                onChange={(slots) => onForm({ ...form, slots })}
              />
            )}
            <RoomChoice form={form} onForm={onForm} rooms={p.rooms} />
            <PlaceChoice form={form} onForm={onForm} places={p.places ?? []} />
            <Dates {...p} />
          </>
        }
      />
    </Screen>
  );
}

/** Jadvalni sanadan almashtirish («Dars kunlari»). */
export function GroupScheduleView(p: {
  groupName: string;
  initial: readonly SlotInput[];
  from: string;
  today: string;
  durationMin: number;
  saving: boolean;
  onSave: (from: string, slots: SlotInput[]) => void;
}) {
  const [from, setFrom] = useState(p.from);
  const [slots, setSlots] = useState<SlotInput[]>(() => [...p.initial]);
  useMainButton({
    text: c.saveFrom.replace('{day}', dayLabel(from)),
    disabled: from < p.from || !slotsReady(slots),
    loading: p.saving,
    onClick: () => p.onSave(from, slots),
  });
  return (
    <Screen title={c.lessonDays} subtitle={p.groupName} narrow>
      <SchedulePick slots={slots} durationMin={p.durationMin} onChange={setSlots} />
      <Section>
        <StartDateRow
          label={c.sinceWhen}
          value={from}
          today={p.today}
          min={p.from}
          onPick={(v) => v && setFrom(v)}
        />
      </Section>
      <Section footer={c.keptBefore.replace('{day}', dayLabel(from))}>
        <ListItem
          before={<ToneIcon icon={CalendarDays} tone="blue" />}
          title={c.currentSchedule}
          subtitle={scheduleText(p.initial) || c.noSchedule}
        />
      </Section>
    </Screen>
  );
}
