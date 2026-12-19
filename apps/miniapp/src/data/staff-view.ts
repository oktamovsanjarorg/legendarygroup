import type { StaffViewKind, StaffViewResult, StudentListRow } from '@lg/contracts';
import { useMutation, useQuery, keepPreviousData } from '@tanstack/react-query';
import { useDebounced } from '../desk/desk-data.js';
import { useApi } from './deps.js';

/** Tanlash ro'yxati: ism yoki kod bo'yicha (≥ 2 belgi); bo'sh — birinchi 20 ta faol o'quvchi. */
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

/** Server: ko'rilayotgan foydalanuvchi nomidan 30 daqiqalik faqat-o'qish tokeni (audit yoziladi). */
export function useOpenView() {
  const api = useApi();
  return useMutation({
    mutationFn: (p: { studentId: string; view: StaffViewKind }) =>
      api.request<StaffViewResult>(`/students/${p.studentId}/staff-view`, {
        method: 'POST',
        body: { view: p.view },
      }),
  });
}
