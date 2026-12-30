import type { Course, GradeScale, Room } from '@lg/contracts';
import { formatMoney, miniappMessages as t } from '@lg/i18n';
import {
  Avatar,
  ListItem,
  MoneyInput,
  Section,
  Segmented,
  TextArea,
  TextField,
  ToneIcon,
  useMainButton,
  useSecondaryButton,
} from '@lg/ui-tg';
import { useState } from 'react';
import { type CourseForm, courseReady } from '../../data/staff-catalog.js';
import { EmptyRow, Fields, Screen } from './form-kit.js';
import { ConfirmSheet } from './kit.js';
import { STAFF_ICONS, toneOf } from './menu-icons.js';

const c = t.staffCourses;
export type CatalogFilter = keyof typeof c.filters;

interface CatalogRow {
  id: string;
  title: string;
  subtitle: string;
  /** Kursning oylik narxi. */
  price?: string;
}

export interface CatalogViewProps {
  courses: readonly CatalogRow[];
  rooms: readonly CatalogRow[];
  filter: CatalogFilter;
  onFilter: (f: CatalogFilter) => void;
  onCourse: (id: string) => void;
  onRoom: (id: string) => void;
  onAddCourse: () => void;
  onAddRoom: () => void;
  /** Bayramlar — ruxsati boʻlsa. */
  onHolidays?: (() => void) | undefined;
}

export const courseRows = (list: readonly Course[]): CatalogRow[] =>
  list.map((x) => ({
    id: x.id,
    title: x.name,
    subtitle: [c.minutes.replace('{n}', String(x.lessonDurationMin)), x.levels.join(', ')]
      .filter(Boolean)
      .join(' · '),
    price: formatMoney(BigInt(x.defaultMonthlyPrice)),
  }));

export const roomRows = (list: readonly Room[]): CatalogRow[] =>
  list.map((x) => ({
    id: x.id,
    title: x.name,
    subtitle: c.capacityOf.replace('{n}', String(x.capacity)),
  }));

/** Doiradagi belgi: «3-xona» → «3», «Matematika» → «Ma». */
const mark = (name: string) => /\d+/.exec(name)?.[0].slice(0, 2) ?? [...name].slice(0, 2).join('');

function Rows(p: {
  title: string;
  empty: string;
  items: readonly CatalogRow[];
  /** Doira rangi: kursda — nomidan, xonalarda — bitta. */
  colorKey?: string;
  onOpen: (id: string) => void;
  /** Arxivda qoʻshilmaydi. */
  onAdd: (() => void) | undefined;
}) {
  return (
    <Section title={p.title} action={p.onAdd && { label: c.create, onClick: p.onAdd }}>
      {p.items.length === 0 && <EmptyRow text={p.empty} />}
      {p.items.map((x) => (
        <ListItem
          key={x.id}
          before={<Avatar name={x.title} text={mark(x.title)} colorKey={p.colorKey ?? x.title} />}
          title={x.title}
          subtitle={x.subtitle}
          after={x.price && <span className="font-semibold text-text">{x.price}</span>}
          chevron
          onClick={() => p.onOpen(x.id)}
        />
      ))}
    </Section>
  );
}

/** MS-21 Kurslar va xonalar (T-150, T-572): bitta sahifada, ostida — Bayramlar. */
export function CatalogView(p: CatalogViewProps) {
  const active = p.filter === 'active';
  return (
    <Screen title={c.title}>
      <Segmented<CatalogFilter>
        label={c.filterLabel}
        value={p.filter}
        options={(['active', 'archived'] as const).map((value) => ({
          value,
          label: c.filters[value],
        }))}
        onChange={p.onFilter}
      />
      <Rows
        title={c.courses}
        empty={c.empty}
        items={p.courses}
        onOpen={p.onCourse}
        onAdd={active ? p.onAddCourse : undefined}
      />
      <Rows
        title={c.roomsTitle}
        empty={c.emptyRooms}
        items={p.rooms}
        colorKey={c.roomsTitle}
        onOpen={p.onRoom}
        onAdd={active ? p.onAddRoom : undefined}
      />
      {active && p.onHolidays && (
        <Section>
          <ListItem
            before={<ToneIcon icon={STAFF_ICONS.holidays} tone={toneOf('holidays')} />}
            title={t.staffCalendar.holidays}
            subtitle={c.holidaysHint}
            chevron
            onClick={p.onHolidays}
          />
        </Section>
      )}
    </Screen>
  );
}

interface ArchiveProps {
  /** Yangi yozuvda — yo'q. */
  archived?: boolean;
  onArchive?: () => void;
}

/** Arxivlash (tasdiq bilan) / arxivdan chiqarish — SecondaryButton. */
function ArchiveButton({ archived, onArchive }: ArchiveProps) {
  const [open, setOpen] = useState(false);
  useSecondaryButton({
    text: archived ? c.restore : c.archive,
    visible: onArchive !== undefined,
    onClick: () => (archived ? onArchive?.() : setOpen(true)),
  });
  return (
    <ConfirmSheet
      open={open}
      title={c.archive}
      action={c.archive}
      danger
      onClose={() => setOpen(false)}
      onConfirm={() => onArchive?.()}
    >
      {c.archiveAsk}
    </ConfirmSheet>
  );
}

export interface CourseFormViewProps extends ArchiveProps {
  title: string;
  form: CourseForm;
  saving: boolean;
  onForm: (f: CourseForm) => void;
  onSave: () => void;
}

const digits = (v: string) => v.replace(/\D/g, '');

const ScalePicker = (p: { value: GradeScale; onChange: (s: GradeScale) => void }) => (
  <Segmented<GradeScale>
    label={c.scale}
    value={p.value}
    options={(['0_5', '0_100'] as const).map((value) => ({ value, label: c.scales[value] }))}
    onChange={p.onChange}
  />
);

export function CourseFormView(p: CourseFormViewProps) {
  const { form, onForm } = p;
  useMainButton({
    text: c.save,
    visible: !p.archived,
    disabled: !courseReady(form),
    loading: p.saving,
    onClick: p.onSave,
  });
  const set = (patch: Partial<CourseForm>) => onForm({ ...form, ...patch });
  return (
    <Screen title={p.title}>
      <Fields footer={c.priceHint}>
        <TextField
          label={c.name}
          value={form.name}
          onChange={(e) => set({ name: e.target.value })}
        />
        <MoneyInput
          label={c.price}
          allowZero
          value={form.price}
          onChange={(price) => set({ price })}
        />
        <TextField
          label={c.duration}
          inputMode="numeric"
          value={form.duration}
          onChange={(e) => set({ duration: digits(e.target.value) })}
        />
        <TextField
          label={c.months}
          inputMode="numeric"
          value={form.months}
          onChange={(e) => set({ months: digits(e.target.value) })}
        />
      </Fields>
      <ScalePicker value={form.scale} onChange={(scale) => set({ scale })} />
      <Fields footer={c.levelsHint}>
        <TextField
          label={c.levels}
          value={form.levels}
          onChange={(e) => set({ levels: e.target.value })}
        />
        <TextArea
          label={c.description}
          rows={3}
          maxLength={1000}
          value={form.description}
          onChange={(e) => set({ description: e.target.value })}
        />
      </Fields>
      <ArchiveButton archived={p.archived} onArchive={p.onArchive} />
    </Screen>
  );
}

export function RoomFormView(
  p: ArchiveProps & {
    title: string;
    initial: { name: string; capacity: number };
    saving: boolean;
    onSave: (v: { name: string; capacity: number }) => void;
  },
) {
  const [name, setName] = useState(p.initial.name);
  const [capacity, setCapacity] = useState(String(p.initial.capacity));
  const n = Number(capacity);
  useMainButton({
    text: c.save,
    visible: !p.archived,
    disabled: name.trim().length < 2 || n < 1 || n > 500,
    loading: p.saving,
    onClick: () => p.onSave({ name: name.trim(), capacity: n }),
  });
  return (
    <Screen title={p.title}>
      <Fields>
        <TextField label={c.name} value={name} onChange={(e) => setName(e.target.value)} />
        <TextField
          label={c.capacity}
          inputMode="numeric"
          value={capacity}
          onChange={(e) => setCapacity(digits(e.target.value))}
        />
      </Fields>
      <ArchiveButton archived={p.archived} onArchive={p.onArchive} />
    </Screen>
  );
}
