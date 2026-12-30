import { type DebtorListResponse, normalizePhone, type StudentListResult } from '@lg/contracts';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useRouterState } from '@tanstack/react-router';
import { useState } from 'react';
import { useMe } from '../session/session.js';
import { useApi } from './deps.js';
import { useGroups } from './staff-org.js';
import { absences, allStudents } from './student-pages.js';
import {
  type Debt,
  fanOptions,
  ROSTER_START,
  type RosterFilters,
  rosterStudent,
  serverSort,
} from './student-roster.js';

type Api = ReturnType<typeof useApi>;

/** Hamma qarzdorlar, muddati bilan — «Qarzdorlar» sahifasi bilan bir xil manba (BR-21). */
async function allDebts(api: Api): Promise<Map<string, Debt>> {
  const out = new Map<string, Debt>();
  let cursor: string | null = null;
  do {
    const p: URLSearchParams = new URLSearchParams({
      bucket: 'all',
      limit: '100',
      ...(cursor ? { cursor } : {}),
    });
    const r: DebtorListResponse = await api.request<DebtorListResponse>(`/billing/debtors?${p}`);
    for (const d of r.items) out.set(d.id, { amount: BigInt(d.debt), days: d.overdueDays });
    cursor = r.nextCursor;
  } while (cursor);
  return out;
}

/** Toʻliq telefon yozilsa — server hamma ota-onaning raqamidan qidiradi. */
function useByPhone(q: string, status: 'active' | 'archived'): ReadonlySet<string> {
  const api = useApi();
  const phone = normalizePhone(q);
  const { data } = useQuery({
    queryKey: ['staff', 'students', 'by-phone', phone, status],
    enabled: phone !== null,
    queryFn: () =>
      api.request<StudentListResult>(
        `/students?${new URLSearchParams({ q: phone ?? '', status, limit: '100' })}`,
      ),
  });
  return new Set(phone ? data?.items.map((s) => s.id) : []);
}

/** MS-04: hamma oʻquvchi bitta roʻyxatda; qarz va davomat ortidan keladi, roʻyxatni kutdirmaydi. */
export function useStudentRoster(f: RosterFilters) {
  const api = useApi();
  const canBill = useMe().permissions.includes('billing.view');
  const status = f.archived ? 'archived' : 'active';
  const sort = serverSort(f.sort);
  const students = useQuery({
    queryKey: ['staff', 'students', 'roster', status, sort],
    queryFn: async () => (await allStudents(api, { status, sort })).map(rosterStudent),
    placeholderData: keepPreviousData,
  });
  const debts = useQuery({
    queryKey: ['staff', 'debtors', 'by-student'],
    queryFn: () => allDebts(api),
    enabled: canBill,
  });
  const ids = f.archived ? [] : (students.data?.map((s) => s.id).sort() ?? []);
  const absent = useQuery({
    queryKey: ['staff', 'students', 'absent', ids],
    queryFn: () => absences(api, ids),
    enabled: ids.length > 0,
    placeholderData: keepPreviousData,
  });
  const byPhone = useByPhone(f.q, status);
  const fans = fanOptions(useGroups('current').data ?? []);
  return { students, debts, canBill, absent: absent.data, byPhone, fans };
}

/** Tarixdagi har kirish oʻz tanlovini eslaydi: «Orqaga» — oʻsha roʻyxat, yangidan kirilsa — toza. */
const kept = new Map<string, RosterFilters>();

export function useRosterFilters() {
  const entry = useRouterState({ select: (s) => s.location.state.__TSR_key ?? '' });
  const [key] = useState(entry);
  const [filters, set] = useState(() => kept.get(key) ?? ROSTER_START);
  return [
    filters,
    (next: RosterFilters) => {
      kept.set(key, next);
      set(next);
    },
  ] as const;
}
