import type { StudentListRow } from '@lg/contracts';
import type { ApiClient } from '@lg/ui-core';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useDebounced } from '../desk/desk-data.js';
import type { StaffView } from '../session/staff-view.js';
import { useApi } from './deps.js';

/** Ko'rish rejimidagi o'quvchi — ro'yxatdan kodi bo'yicha (xodimning scope'i bilan). */
export async function viewedStudent(
  api: ApiClient,
  view: StaffView,
): Promise<StudentListRow | undefined> {
  const q = encodeURIComponent(view.code || view.name);
  const res = await api.request<{ items: StudentListRow[] }>(`/students?q=${q}&limit=20`);
  return res.items.find((s) => s.id === view.studentId);
}

/** Tanlash ro'yxati: ism yoki kod bo'yicha (≥ 2 belgi); bo'sh — birinchi 20 ta (ustozga — o'z guruhlari). */
export function useViewCandidates(q: string) {
  const api = useApi();
  const term = useDebounced(q.trim());
  return useQuery({
    queryKey: ['staff-view', 'candidates', term],
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const p = new URLSearchParams({ limit: '20', sort: 'name', status: 'active' });
      if (term.length >= 2) p.set('q', term);
      const r = await api.request<{ items: StudentListRow[] }>(`/students?${p.toString()}`);
      return r.items;
    },
  });
}
