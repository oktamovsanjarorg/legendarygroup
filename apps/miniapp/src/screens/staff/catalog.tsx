import type { Course, GradeScale, Room } from '@lg/contracts';
import { formatMoney, miniappMessages as t } from '@lg/i18n';
import {
  Avatar,
  ListItem,
  RowArea,
  RowField,
  Section,
  Segmented,
  SectionTitle,
  ToneIcon,
  useMainButton,
} from '@lg/ui-tg';
import { Archive, ArchiveRestore, Plus } from 'lucide-react';
import { useState } from 'react';
import { type CourseForm, courseReady } from '../../data/staff-catalog.js';
import { EmptyRow, Screen } from './form-kit.js';
import { type ArchiveProps, ArchiveRow } from './catalog-archive.js';
import { useDeskList } from '../../desk/pane.js';
import { CatalogDesk, mark } from './catalog-desk.js';
import { STAFF_ICONS, toneOf } from './menu-icons.js';

const c = t.staffCourses;
export type CatalogFilter = 'active' | 'archived';

export interface CatalogRow {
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

/** `groups` — kurs → hozirgi guruhlar soni. */
export const courseRows = (
  list: readonly Course[],
  groups: ReadonlyMap<string, number> = new Map(),
): CatalogRow[] =>
  list.map((x) => {
    const n = groups.get(x.id);
    return {
      id: x.id,
      title: x.name,
      subtitle: [
        c.minutes.replace('{n}', String(x.lessonDurationMin)),
        n ? c.groupCount.replace('{n}', String(n)) : '',
      ]
        .filter(Boolean)
        .join(' · '),
      price: formatMoney(BigInt(x.defaultMonthlyPrice), { withCurrency: false }),
    };
  });

export const roomRows = (list: readonly Room[]): CatalogRow[] =>
  list.map((x) => ({
    id: x.id,
    title: x.name,
    subtitle: c.capacityOf.replace('{n}', String(x.capacity)),
  }));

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
          after={x.price && <span className="text-base font-bold text-text">{x.price}</span>}
          chevron={!x.price}
          onClick={() => p.onOpen(x.id)}
        />
      ))}
    </Section>
  );
}

/** MS-21 Kurslar va xonalar (T-150, T-572): bitta sahifada; arxiv va Bayramlar — ostida. */
export function CatalogView(p: CatalogViewProps) {
  return useDeskList() ? <CatalogDesk {...p} /> : <CatalogList {...p} />;
}

function CatalogList(p: CatalogViewProps) {
  const active = p.filter === 'active';
  return (
    <Screen title={active ? c.title : c.archived}>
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
      <Section>
        <ListItem
          before={<ToneIcon icon={active ? Archive : ArchiveRestore} tone="slate" />}
          title={active ? c.archived : c.backToActive}
          chevron
          onClick={() => p.onFilter(active ? 'archived' : 'active')}
        />
        {active && p.onHolidays && (
          <ListItem
            before={<ToneIcon icon={STAFF_ICONS.holidays} tone={toneOf('holidays')} />}
            title={t.staffCalendar.holidays}
            subtitle={c.holidaysHint}
            chevron
            onClick={p.onHolidays}
          />
        )}
      </Section>
    </Screen>
  );
}

export interface CourseFormViewProps extends ArchiveProps {
  /** Tahrirda — kurs nomi; yangisida yoʻq. */
  name?: string;
  form: CourseForm;
  saving: boolean;
  onForm: (f: CourseForm) => void;
  onSave: () => void;
}

const digits = (v: string) => v.replace(/\D/g, '');
const money = (v: bigint | null) => (v === null ? '' : formatMoney(v, { withCurrency: false }));
const readMoney = (v: string) => {
  const d = digits(v).slice(0, 12);
  return d === '' ? null : BigInt(d);
};

type FormProps = Pick<CourseFormViewProps, 'form' | 'onForm'>;

/** Kam kerak boʻladiganlari: darajalar, davomiyligi, tavsif. */
function More({ form, onForm }: FormProps) {
  const [open, setOpen] = useState(false);
  const set = (patch: Partial<CourseForm>) => onForm({ ...form, ...patch });
  if (!open)
    return (
      <Section>
        <ListItem
          before={<ToneIcon icon={Plus} tone="slate" />}
          title={c.more}
          subtitle={c.moreHint}
          chevron
          onClick={() => setOpen(true)}
        />
      </Section>
    );
  return (
    <Section footer={c.levelsHint}>
      <RowField
        label={c.months}
        inputMode="numeric"
        value={form.months}
        onChange={(e) => set({ months: digits(e.target.value) })}
      />
      <RowField
        label={c.levels}
        value={form.levels}
        onChange={(e) => set({ levels: e.target.value })}
      />
      <RowArea
        label={c.description}
        maxLength={1000}
        value={form.description}
        onChange={(e) => set({ description: e.target.value })}
      />
    </Section>
  );
}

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
    <Screen title={p.name ? c.editCourse : c.add} subtitle={p.name} narrow>
      <Section>
        <RowField
          label={c.name}
          value={form.name}
          onChange={(e) => set({ name: e.target.value })}
        />
      </Section>
      <div className="flex flex-col gap-2">
        <div className="grid grid-cols-2 gap-2.5">
          <Section>
            <RowField
              label={c.price}
              inputMode="numeric"
              autoComplete="off"
              value={money(form.price)}
              onChange={(e) => set({ price: readMoney(e.target.value) })}
            />
          </Section>
          <Section>
            <RowField
              label={c.duration}
              inputMode="numeric"
              value={form.duration}
              onChange={(e) => set({ duration: digits(e.target.value) })}
            />
          </Section>
        </div>
        <p className="px-1 text-sm text-text-muted">{c.priceHint}</p>
      </div>
      <div className="flex flex-col gap-2">
        <SectionTitle>{c.scale}</SectionTitle>
        <Segmented<GradeScale>
          label={c.scale}
          value={form.scale}
          options={(['0_5', '0_100'] as const).map((value) => ({ value, label: c.scales[value] }))}
          onChange={(scale) => set({ scale })}
        />
      </div>
      <More form={form} onForm={onForm} />
      <ArchiveRow archived={p.archived} onArchive={p.onArchive} />
    </Screen>
  );
}

export function RoomFormView(
  p: ArchiveProps & {
    /** Tahrirda — xona nomi; yangisida yoʻq. */
    name?: string;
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
    <Screen title={p.name ? c.editRoom : c.addRoom} subtitle={p.name} narrow>
      <div className="grid grid-cols-2 gap-2.5">
        <Section>
          <RowField label={c.name} value={name} onChange={(e) => setName(e.target.value)} />
        </Section>
        <Section>
          <RowField
            label={c.capacity}
            inputMode="numeric"
            value={capacity}
            onChange={(e) => setCapacity(digits(e.target.value))}
          />
        </Section>
      </div>
      <ArchiveRow archived={p.archived} onArchive={p.onArchive} />
    </Screen>
  );
}
