import type { StudentDetail, StudentGuardian } from '@lg/contracts';
import { useQuery } from '@tanstack/react-query';
import { useApi } from './deps.js';

/** T-265: oʻquvchining ota-onalari (`GET /students/:id` — oʻquvchiga telefon koʻrinmaydi). */
export function useStudentGuardians(studentId: string) {
  const api = useApi();
  return useQuery({
    queryKey: ['student', 'guardians', studentId],
    queryFn: async (): Promise<StudentGuardian[]> =>
      (await api.request<StudentDetail>(`/students/${studentId}`)).guardians,
  });
}
