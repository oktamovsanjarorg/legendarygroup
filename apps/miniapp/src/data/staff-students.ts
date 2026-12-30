import type {
  AttendanceMonthItem,
  StudentBalanceItem,
  StudentCounts,
  StudentListRow,
} from '@lg/contracts';
import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useDebounced } from '../desk/desk-data.js';
import { useApi } from './deps.js';
import type { StudentHit } from '../screens/staff/search.js';
import { studentHit } from './staff-map.js';

/** Sahifa — 20 ta. */
const PAGE = 20;

/** Server qidiruvi (≥ 2 belgi): ism, kod yoki toʻliq telefon. */
export interface StudentFilters {
  q: string;
}
export const DEFAULT_FILTERS: StudentFilters = { q: '' };

export function studentListUrl(f: StudentFilters, cursor: string | null): string {
  const p = new URLSearchParams({ limit: String(PAGE), sort: 'name', status: 'active' });
  const q = f.q.trim();
  if (q.length >= 2) p.set('q', q);
  if (cursor) p.set('cursor', cursor);
  return `/students?${p.toString()}`;
}

/**
 * Faol va arxivdagilar soni; ikki va undan koʻp belgi yozilsa — shu qidiruvga mosi. `found` —
 * son aynan yozib boʻlingan qidiruvniki (yozish davom etayotganda eski son chiqmasin).
 */
export function useStudentCounts(search: string) {
  const api = useApi();
  const text = search.trim();
  const q = useDebounced(text);
  const url = q.length >= 2 ? `/students/counts?${new URLSearchParams({ q })}` : '/students/counts';
  const { data, isPlaceholderData } = useQuery({
    queryKey: ['staff', 'students', 'counts', url],
    queryFn: () => api.request<StudentCounts>(url),
    placeholderData: keepPreviousData,
  });
  return { counts: data, found: text.length >= 2 && q === text && !isPlaceholderData };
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
      // Katta guruhda ham hamma oʻquvchining qarzi va boti koʻrinsin — 100 tadan sahifalab.
      const hits: StudentHit[] = [];
      let cursor: string | null = null;
      do {
        const after: string = cursor ? `&cursor=${encodeURIComponent(cursor)}` : '';
        const r: { items: StudentListRow[]; nextCursor?: string | null } = await api.request(
          `/students?groupId=${groupId}&limit=100&status=active${after}`,
        );
        hits.push(...(await tagged(api, r.items)));
        cursor = r.nextCursor ?? null;
      } while (cursor);
      return new Map(hits.map((h) => [h.id, h]));
    },
  });
}

/**
 * Server qidiruvi, sahifalab (toʻlov uchun). «Oʻquvchilar» roʻyxatining oʻzi — `student-roster.ts`.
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
