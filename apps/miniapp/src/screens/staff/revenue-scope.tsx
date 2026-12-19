import { miniappMessages as t } from '@lg/i18n';
import { FilterBar, FilterSelect, FilterToggle } from '@lg/ui-tg';
import { BookOpen, GraduationCap, MapPin } from 'lucide-react';
import type { RevenueScopeState } from '../../data/staff-reports.js';

const c = t.staffReports;

export interface RevenueScopeProps {
  value: RevenueScopeState;
  places: readonly string[];
  subjects: readonly string[];
  teachers: readonly { id: string; name: string }[];
  onChange: (v: RevenueScopeState) => void;
}

const named = (all: string, list: readonly string[]) => [
  { value: '', label: all },
  ...list.map((x) => ({ value: x, label: x })),
];

/** Tushum filtrlari (T-521): joy + fan + ustoz birga ishlaydi. */
export function RevenueScopeBar(p: RevenueScopeProps) {
  const { value: v, onChange } = p;
  return (
    <FilterBar label={c.filters}>
      <FilterToggle label={c.today} on={v.today} onChange={(today) => onChange({ ...v, today })} />
      {p.places.length > 0 && (
        <FilterSelect
          label={c.by.place}
          icon={MapPin}
          value={v.place}
          defaultValue=""
          options={named(c.allPlaces, p.places)}
          onChange={(place) => onChange({ ...v, place })}
        />
      )}
      {p.subjects.length > 0 && (
        <FilterSelect
          label={c.by.subject}
          icon={BookOpen}
          value={v.subject}
          defaultValue=""
          options={named(c.allSubjects, p.subjects)}
          onChange={(subject) => onChange({ ...v, subject })}
        />
      )}
      {p.teachers.length > 1 && (
        <FilterSelect
          label={c.by.teacher}
          icon={GraduationCap}
          value={v.teacherId}
          defaultValue=""
          options={[
            { value: '', label: c.allTeachers },
            ...p.teachers.map((x) => ({ value: x.id, label: x.name })),
          ]}
          onChange={(teacherId) => onChange({ ...v, teacherId })}
        />
      )}
    </FilterBar>
  );
}
