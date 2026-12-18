import type { GuardianHome, GuardianTestResult } from '@lg/contracts';
import { useQuery } from '@tanstack/react-query';
import { useApi } from './deps.js';

/** T-260: MG-01 «Diqqat» va oxirgi test — bitta soʻrov (`GET /guardian/home`), doira serverda. */
export function useGuardianHome(studentId: string | undefined) {
  const api = useApi();
  return useQuery({
    queryKey: ['guardian', 'home', studentId],
    enabled: studentId !== undefined,
    queryFn: () =>
      api.request<GuardianHome>(`/guardian/home?studentId=${encodeURIComponent(studentId ?? '')}`),
  });
}

/** T-261 MG-03: farzandning onlayn test natijasi (topshirilmagan / begona — 404). */
export function useChildTestResult(studentId: string | undefined, testId: string) {
  const api = useApi();
  return useQuery({
    queryKey: ['guardian', 'test', studentId, testId],
    enabled: studentId !== undefined,
    queryFn: () =>
      api.request<GuardianTestResult>(
        `/guardian/tests/${encodeURIComponent(testId)}?studentId=${encodeURIComponent(studentId ?? '')}`,
      ),
  });
}
