import type { StudentSort } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import {
  EmptyState,
  FilterBar,
  FilterSelect,
  FilterToggle,
  ListItem,
  SearchField,
  Section,
  Segmented,
} from '@lg/ui-tg';
import { ArrowDownAZ, BookOpen, Users } from 'lucide-react';
import { STUDENT_TABS, type StudentFilters, type StudentTab } from '../../data/staff-students.js';
import type { StudentHit } from './search.js';
import { StudentTags, studentLine } from './student-tags.js';

const c = t.students;
const st = t.studentTabs;
const SORTS: readonly StudentSort[] = ['name', 'course', 'code', 'newest'];

export interface StudentListViewProps {
  /** Sarlavha (sukut — «O'quvchilar»; to'lov uchun — «Kimdan to'lov?»). */
  title?: string;
  filters: StudentFilters;
  /** Boʻlimlar soni (yuklanmagan boʻlsa — sonsiz). */
  counts?: Record<StudentTab, number> | undefined;
  courses: readonly { id: string; name: string }[];
  items: readonly StudentHit[];
  loading: boolean;
  /** Tartib/filtr almashdi, yangi ro'yxat kelmoqda — eski ro'yxat xira (T-187). */
  refreshing?: boolean;
  hasMore: boolean;
  loadingMore: boolean;
  onFilters: (f: StudentFilters) => void;
  onMore: () => void;
  onOpen: (s: StudentHit) => void;
}

const ALL = 'all';

/** Boʻlimlar: faol · guruhsiz · arxiv, har biri soni bilan (toʻlovlar ekrani uslubida). */
function Tabs(p: Pick<StudentListViewProps, 'filters' | 'counts' | 'onFilters'>) {
  const label = (v: StudentTab) => (p.counts ? `${st.tabs[v]} ${p.counts[v]}` : st.tabs[v]);
  return (
    <Segmented<StudentTab>
      label={st.label}
      value={p.filters.status}
      options={STUDENT_TABS.map((v) => ({ value: v, label: label(v) }))}
      onChange={(status) => p.onFilters({ ...p.filters, status })}
    />
  );
}

/** Fan, tartib, ota-ona botda emas (T-318) — bitta ixcham qator (T-178). */
function Filters(p: Pick<StudentListViewProps, 'filters' | 'courses' | 'onFilters'>) {
  const f = p.filters;
  return (
    <FilterBar label={c.filters}>
      {p.courses.length > 0 && (
        <FilterSelect
          label={c.course}
          icon={BookOpen}
          value={f.courseId ?? ALL}
          defaultValue={ALL}
          options={[
            { value: ALL, label: c.allCourses },
            ...p.courses.map((x) => ({ value: x.id, label: x.name })),
          ]}
          onChange={(v) => p.onFilters({ ...f, courseId: v === ALL ? null : v })}
        />
      )}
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

function Row({ s, onOpen }: { s: StudentHit; onOpen: (s: StudentHit) => void }) {
  return (
    <ListItem
      title={<span className="font-semibold">{s.name}</span>}
      subtitle={studentLine(s)}
      meta={<StudentTags s={s} />}
      chevron
      onClick={() => onOpen(s)}
    />
  );
}

/** «Fan bo'yicha»: ketma-ket bir xil fan — bitta bo'lim (server shu tartibda beradi). */
function bySections(items: readonly StudentHit[]) {
  const out: { title: string; items: StudentHit[] }[] = [];
  for (const s of items) {
    const title = s.course ?? c.noCourse;
    const last = out.at(-1);
    if (last?.title === title) last.items.push(s);
    else out.push({ title, items: [s] });
  }
  return out;
}

function Rows(p: Pick<StudentListViewProps, 'items' | 'onOpen'> & { sections: boolean }) {
  if (!p.sections)
    return (
      <Section>
        {p.items.map((s) => (
          <Row key={s.id} s={s} onOpen={p.onOpen} />
        ))}
      </Section>
    );
  return (
    <>
      {bySections(p.items).map((sec) => (
        <Section key={sec.title} title={sec.title}>
          {sec.items.map((s) => (
            <Row key={s.id} s={s} onOpen={p.onOpen} />
          ))}
        </Section>
      ))}
    </>
  );
}

/**
 * MS-04 O'quvchilar (T-177): qidiruv + fan, tartib, holat; ro'yxat sahifalab. Qidiruv — ism,
 * telefon yoki ID (oʻ/o' farqsiz, server qoidasi).
 */
export function StudentListView(p: StudentListViewProps) {
  const f = p.filters;
  const empty = !p.loading && p.items.length === 0;
  return (
    <main className="flex flex-col gap-3 p-2 pt-3">
      <h1 className="px-2 text-2xl font-bold text-text">{p.title ?? c.title}</h1>
      <SearchField
        value={f.q}
        placeholder={t.search.placeholder}
        clearLabel={t.attendance.cancel}
        onChange={(q) => p.onFilters({ ...f, q })}
      />
      <Tabs filters={f} counts={p.counts} onFilters={p.onFilters} />
      <Filters filters={f} courses={p.courses} onFilters={p.onFilters} />
      {f.noParentBot && <p className="px-4 text-sm text-text-muted">{t.parentBot.hint}</p>}
      {f.status === 'noGroup' && <p className="px-4 text-sm text-text-muted">{st.noGroupHint}</p>}
      {p.refreshing && (
        <p role="status" className="px-4 text-sm text-text-muted">
          {c.refreshing}
        </p>
      )}
      {empty ? (
        <EmptyState
          title={f.q.trim().length >= 2 ? t.search.notFound : c.empty}
          hint={f.q.trim().length >= 2 ? t.search.notFoundHint : c.emptyHint}
          action={<Users className="size-6 text-text-muted" aria-hidden />}
        />
      ) : (
        <div
          aria-busy={p.refreshing || undefined}
          className={`flex flex-col gap-3 transition-opacity ${p.refreshing ? 'opacity-50' : ''}`}
        >
          <Rows items={p.items} onOpen={p.onOpen} sections={f.sort === 'course'} />
        </div>
      )}
      {p.hasMore && (
        <button
          type="button"
          onClick={p.onMore}
          disabled={p.loadingMore}
          className="min-h-11 rounded-xl bg-bg text-sm font-semibold text-link disabled:opacity-50"
        >
          {c.more}
        </button>
      )}
    </main>
  );
}
