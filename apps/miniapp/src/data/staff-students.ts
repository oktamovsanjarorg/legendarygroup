import type {
  AttendanceMonthItem,
  StudentBalanceItem,
  StudentCounts,
  StudentListRow,
  StudentSort,
} from '@lg/contracts';
import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useDebounced } from '../desk/desk-data.js';
import { useApi } from './deps.js';
import type { StudentHit } from '../screens/staff/search.js';
import { studentHit } from './staff-map.js';

/** Sahifa — 20 ta. */
const PAGE = 20;

export type StudentTab = 'active' | 'noGroup' | 'archived';
export const STUDENT_TABS = ['active', 'noGroup', 'archived'] as const satisfies StudentTab[];

export interface StudentFilters {
  q: string;
  /** `null` — barcha kurslar. */
  courseId: string | null;
  /** T-524: fan — guruh «Fan» yorligʻi (`null` — hammasi). */
  subject: string | null;
  /** T-524: bitta guruh (`null` — hammasi). */
  groupId: string | null;
  sort: StudentSort;
  /** Boʻlim: faol, guruhsiz (faol, lekin hech bir guruhda emas), arxiv. */
  status: StudentTab;
  /** T-318: faqat ota-onasi botda boʻlmaganlar (xabar bormaydi — taklif qilish uchun). */
  noParentBot: boolean;
}

export const DEFAULT_FILTERS: StudentFilters = {
  q: '',
  courseId: null,
  subject: null,
  groupId: null,
  sort: 'name',
  status: 'active',
  noParentBot: false,
};

/** Qidiruv, fan, ota-ona boti — roʻyxat va boʻlimlar soni uchun umumiy. */
type FilterKeys = 'q' | 'courseId' | 'subject' | 'groupId' | 'noParentBot';
function filterParams(f: Pick<StudentFilters, FilterKeys>) {
  const p = new URLSearchParams();
  const q = f.q.trim();
  if (q.length >= 2) p.set('q', q);
  if (f.courseId) p.set('courseId', f.courseId);
  if (f.subject) p.set('subject', f.subject);
  if (f.groupId) p.set('groupId', f.groupId);
  if (f.noParentBot) p.set('parentBot', 'missing');
  return p;
}

export function studentListUrl(f: StudentFilters, cursor: string | null): string {
  const p = new URLSearchParams({
    limit: String(PAGE),
    sort: f.sort,
    status: f.status === 'archived' ? 'archived' : 'active',
  });
  if (f.status === 'noGroup') p.set('group', 'none');
  for (const [k, v] of filterParams(f)) p.set(k, v);
  if (cursor) p.set('cursor', cursor);
  return `/students?${p.toString()}`;
}

export const studentCountsUrl = (f: StudentFilters): string => {
  const p = filterParams(f).toString();
  return p ? `/students/counts?${p}` : '/students/counts';
};

/** Boʻlimlar soni (faol · guruhsiz · arxiv) — qidiruv va filtr bilan. */
export function useStudentCounts(f: StudentFilters) {
  const api = useApi();
  const q = useDebounced(f.q.trim());
  const url = studentCountsUrl({ ...f, q });
  return useQuery({
    queryKey: ['staff', 'students', 'counts', url],
    queryFn: () => api.request<StudentCounts>(url),
    placeholderData: keepPreviousData,
  });
}

type Api = ReturnType<typeof useApi>;

/** Oy davomati — sahifa uchun bitta soʻrov; olinmasa teg chiqmaydi (roʻyxat ishlayveradi). */
async function monthOf(api: Api, ids: string): Promise<Map<string, AttendanceMonthItem>> {
  if (!ids) return new Map();
  return api
    .request<{ items: AttendanceMonthItem[] }>(`/attendance/month-summary?ids=${ids}`)
    .then((m) => new Map(m.items.map((i) => [i.studentId, i])))
    .catch(() => new Map());
}

/** Sahifadagi hammaning qarzi — bitta soʻrov (T-527; ilgari har oʻquvchiga alohida edi). */
async function balancesOf(api: Api, ids: string): Promise<Map<string, bigint>> {
  if (!ids) return new Map();
  const r = await api.request<{ items: StudentBalanceItem[] }>(`/billing/balances?ids=${ids}`);
  return new Map(r.items.map((i) => [i.studentId, BigInt(i.balance)]));
}

/** T-230: roʻyxat qatorlari + teglar (qarz, oy davomati). */
async function tagged(api: Api, rows: readonly StudentListRow[]): Promise<StudentHit[]> {
  const ids = rows.map((s) => s.id).join(',');
  const [month, balances] = await Promise.all([monthOf(api, ids), balancesOf(api, ids)]);
  return rows.map((s) => {
    const balance = balances.get(s.id);
    // «Toʻlangan» deb notoʻgʻri koʻrsatishdan koʻra — xato va qayta yuklash
    if (balance === undefined) throw new Error(`Balans kelmadi: ${s.id}`);
    return { ...studentHit(s, -balance), month: month.get(s.id) ?? null };
  });
}

/** T-230: guruh ichidagi roʻyxat teglari — `studentId` → qator. */
export function useGroupTags(groupId: string) {
  const api = useApi();
  return useQuery({
    queryKey: ['staff', 'students', 'group-tags', groupId],
    queryFn: async () => {
      const r = await api.request<{ items: StudentListRow[] }>(
        `/students?groupId=${groupId}&limit=100&status=active`,
      );
      return new Map((await tagged(api, r.items)).map((h) => [h.id, h]));
    },
  });
}

/**
 * MS-04 O'quvchilar (T-177): ro'yxat — qidiruv (≥ 2 belgi), kurs (fan), tartib va holat bo'yicha;
 * sahifalab («Yana ko'rsatish»). O'quvchilar ko'payganda ham tez topiladi.
 */
export function useStudentList(f: StudentFilters, enabled = true) {
  const api = useApi();
  const q = useDebounced(f.q.trim());
  const filters = { ...f, q };
  return useInfiniteQuery({
    queryKey: ['staff', 'students', filters],
    enabled,
    initialPageParam: null as string | null,
    placeholderData: keepPreviousData,
    queryFn: async ({ pageParam }) => {
      const r = await api.request<{ items: StudentListRow[]; nextCursor: string | null }>(
        studentListUrl(filters, pageParam),
      );
      return { items: await tagged(api, r.items), next: r.nextCursor };
    },
    getNextPageParam: (last) => last.next ?? undefined,
    select: (d) => d.pages.flatMap((p) => p.items),
  });
}
