import type {
  ConfirmExcelImportRequest,
  ExcelImportView,
  ReplaceExcelImportRequest,
  UpdateExcelImportRequest,
} from '@lg/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useApi } from './deps.js';
import { useRefreshTests } from './teacher-online.js';

const key = (id: string) => ['test-excel', id] as const;

/** T-586: Excel fayldagi natijalar — faqat faylni yuborgan xodimga. */
export function useExcelImport(id: string) {
  const api = useApi();
  return useQuery({
    queryKey: key(id),
    queryFn: () => api.request<ExcelImportView>(`/tests/excel/${id}`),
  });
}

/** Guruh, nom, sana, eng yuqori ball yoki kalit: server qayta solishtirib, yangi holatni qaytaradi. */
export function useUpdateExcelImport(id: string) {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: UpdateExcelImportRequest) =>
      api.request<ExcelImportView>(`/tests/excel/${id}`, { method: 'PATCH', body }),
    onSuccess: (view) => qc.setQueryData(key(id), view),
  });
}

/** Saqlash: xodim «Ha, shu» degan va bir xil ismlidan tanlagan qatorlar. */
export function useConfirmExcelImport(id: string) {
  const api = useApi();
  const qc = useQueryClient();
  const refresh = useRefreshTests();
  return useMutation({
    mutationFn: (body: ConfirmExcelImportRequest) =>
      api.request<ExcelImportView>(`/tests/excel/${id}/confirm`, { method: 'POST', body }),
    onSuccess: (view) => {
      qc.setQueryData(key(id), view);
      refresh();
    },
  });
}

/** «Almashtirish»: shu koʻrib chiqish oʻrniga yangi fayl. */
export function useReplaceExcelImport(id: string) {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: ReplaceExcelImportRequest) =>
      api.request<ExcelImportView>(`/tests/excel/${id}/replace`, { method: 'POST', body }),
    onSuccess: (view) => qc.setQueryData(key(view.id), view),
  });
}
