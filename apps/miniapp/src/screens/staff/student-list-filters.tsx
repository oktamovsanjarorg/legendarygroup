import type { StudentSort } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { FilterBar, FilterSelect, FilterToggle } from '@lg/ui-tg';
import { ArrowDownAZ, BookOpen, Users } from 'lucide-react';
import type { StudentFilters } from '../../data/staff-students.js';

const c = t.students;
const st = t.studentTabs;
const SORTS: readonly StudentSort[] = ['name', 'course', 'code', 'newest'];
const ALL = 'all';

export interface ListOption {
  id: string;
  name: string;
}

export interface StudentListFiltersProps {
  filters: StudentFilters;
  /** Kurslar — fan yorligʻi hech bir guruhda boʻlmasa (2+ boʻlsa) fan filtri shulardan. */
  courses: readonly ListOption[];
  /** T-524: guruhlardagi «Fan» yorliqlari (toza, takrorsiz, A–Z). */
  subjects?: readonly string[] | undefined;
  /** T-524: amaldagi guruhlar (toza nom, fan → raqam tartibida). */
  groups?: readonly ListOption[] | undefined;
  onFilters: (f: StudentFilters) => void;
}

/**
 * Fan: guruhlardagi «Fan» yorligʻi; yorliq yoʻq boʻlsa — kurslar (bittagina kurs filtr emas, chiqmaydi).
 * Fan almashsa guruh tanlovi tozalanadi (boshqa fandagi guruh qolib ketmasin).
 */
function SubjectSelect({ filters: f, courses, subjects = [], onFilters }: StudentListFiltersProps) {
  const bySubject = subjects.length > 0;
  if (!bySubject && courses.length < 2) return null;
  const options = bySubject ? subjects.map((s) => ({ id: s, name: s })) : courses;
  const value = (bySubject ? f.subject : f.courseId) ?? ALL;
  return (
    <FilterSelect
      label={c.course}
      icon={BookOpen}
      value={value}
      defaultValue={ALL}
      options={[
        { value: ALL, label: c.allCourses },
        ...options.map((x) => ({ value: x.id, label: x.name })),
      ]}
      onChange={(v) => {
        const picked = v === ALL ? null : v;
        onFilters(
          bySubject
            ? { ...f, subject: picked, groupId: null }
            : { ...f, courseId: picked, groupId: null },
        );
      }}
    />
  );
}

function GroupSelect({ filters: f, groups = [], onFilters }: StudentListFiltersProps) {
  if (groups.length < 2 && f.groupId === null) return null;
  return (
    <FilterSelect
      label={st.group}
      icon={Users}
      value={f.groupId ?? ALL}
      defaultValue={ALL}
      options={[
        { value: ALL, label: st.allGroups },
        ...groups.map((g) => ({ value: g.id, label: g.name })),
      ]}
      onChange={(v) => onFilters({ ...f, groupId: v === ALL ? null : v })}
    />
  );
}

/** Fan, guruh, tartib, ota-ona botda emas (T-318) — bitta ixcham qator (T-178). */
export function StudentListFilters(p: StudentListFiltersProps) {
  const f = p.filters;
  return (
    <FilterBar label={c.filters}>
      <SubjectSelect {...p} />
      <GroupSelect {...p} />
      <FilterSelect
        label={c.sort}
        icon={ArrowDownAZ}
        value={f.sort}
        defaultValue="name"
        options={SORTS.map((v) => ({ value: v, label: c.sorts[v] }))}
        onChange={(sort) => p.onFilters({ ...f, sort })}
      />
      <FilterToggle
        label={t.parentBot.filter}
        on={f.noParentBot}
        onChange={(on) => p.onFilters({ ...f, noParentBot: on })}
      />
    </FilterBar>
  );
}
