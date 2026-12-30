import type {
  BulkReminderPreview,
  BulkReminderResponse,
  DebtorBucket,
  DebtorItem,
  DebtorListQueryInput,
  DebtorListResponse,
} from '@lg/contracts';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useApi } from './deps.js';

const KEY = ['staff', 'debtors'] as const;

export type DebtorSortKey = NonNullable<DebtorListQueryInput['sort']>;
export interface DebtorSort {
  key: DebtorSortKey;
  dir: 'asc' | 'desc';
}

export interface DebtorFilter {
  bucket: DebtorBucket;
  search: string;
  /** Kompyuter jadvalidagi tartib; yoʻq — server tartibi (eng koʻp kechikkan birinchi). */
  sort?: DebtorSort | undefined;
}
export const ALL_DEBTORS: DebtorFilter = { bucket: 'all', search: '' };

/** Bitta belgi bilan qidirilmaydi — har harfda butun ro'yxat qayta so'ralmasin. */
function filterQuery(f: DebtorFilter): URLSearchParams {
  const q = new URLSearchParams({ bucket: f.bucket });
  const search = f.search.trim();
  if (search.length >= 2) q.set('search', search);
  if (f.sort) {
    q.set('sort', f.sort.key);
    q.set('dir', f.sort.dir);
  }
  return q;
}

export function debtorsPath(f: DebtorFilter, cursor: string): string {
  const q = filterQuery(f);
  q.set('limit', '100');
  if (cursor) q.set('cursor', cursor);
  return `/billing/debtors?${q.toString()}`;
}

export interface DebtorsData {
  items: DebtorItem[];
  total: bigint;
  /** Filtrdagi qarzdorlar soni (barcha sahifalar). */
  count: number;
  /** Shu filtrda eslatma yetib bormaydiganlar. */
  unreachable: number;
  /** Har muddatda nechta — tanlangan muddatga bogʻliq emas. */
  buckets: DebtorListResponse['bucketCounts'];
}

/** MS-08: eng ko'p kechikkan birinchi (saralash — serverda). */
export function useDebtors(filter: DebtorFilter, enabled = true) {
  const api = useApi();
  return useInfiniteQuery({
    queryKey: [...KEY, debtorsPath(filter, '')],
    enabled,
    initialPageParam: '',
    queryFn: ({ pageParam }) => api.request<DebtorListResponse>(debtorsPath(filter, pageParam)),
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    select: (d): DebtorsData => ({
      items: d.pages.flatMap((p) => p.items),
      total: BigInt(d.pages[0]?.totalDebt ?? '0'),
      count: d.pages[0]?.count ?? 0,
      unreachable: d.pages[0]?.unreachableCount ?? 0,
      buckets: d.pages[0]?.bucketCounts ?? { all: 0, d0_7: 0, d8_30: 0, d30: 0 },
    }),
    placeholderData: (prev) => prev,
  });
}

export function useRemindDebtor() {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (d: DebtorItem) =>
      api.request(`/billing/debtors/${d.id}/remind`, { method: 'POST' }),
    onSettled: () => qc.invalidateQueries({ queryKey: KEY }),
  });
}

/** «N kishiga eslatish»: kimga va qanday matn ketadi — roʻyxatdagi filtr bilan (T-561). */
export function useRemindPreview(filter: DebtorFilter, enabled = true) {
  const api = useApi();
  const path = `/billing/debtors/remind-preview?${filterQuery(filter).toString()}`;
  return useQuery({
    queryKey: [...KEY, path],
    enabled,
    queryFn: () => api.request<BulkReminderPreview>(path),
  });
}

/** Faqat koʻrilgan oʻquvchilar yuboriladi; takror bosilsa server ikkinchi xabarni yubormaydi. */
export function useRemindMany() {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (studentIds: string[]) =>
      api.request<BulkReminderResponse>('/billing/debtors/remind', {
        method: 'POST',
        body: { studentIds },
      }),
    onSettled: () => qc.invalidateQueries({ queryKey: KEY }),
  });
}
