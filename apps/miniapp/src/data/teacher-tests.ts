import type {
  CreateOnlineTestRequest,
  OnlineTestView,
  SaveOnlineTestRequest,
  TeacherTestItem,
  TestAudienceOptions,
  TestTargets,
} from '@lg/contracts';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useApi } from './deps.js';
import { useRefreshTests } from './teacher-online.js';
import { TESTS_KEY } from './tests.js';

/** «Testlar» roʻyxati (T-535): ustozning hamma guruhlari yoki bitta guruh. */
export function useTeacherTests(groupId?: string, enabled = true) {
  const api = useApi();
  return useQuery({
    queryKey: [...TESTS_KEY, 'mine', groupId ?? 'all'],
    queryFn: () =>
      api.request<TeacherTestItem[]>(`/tests/mine${groupId ? `?groupId=${groupId}` : ''}`),
    enabled,
  });
}

/** «Kimga»: tanlash mumkin boʻlgan guruhlar va oʻquvchilar. */
export function useTestAudience(enabled = true) {
  const api = useApi();
  return useQuery({
    queryKey: [...TESTS_KEY, 'whom'],
    queryFn: () => api.request<TestAudienceOptions>('/tests/whom'),
    enabled,
  });
}

/**
 * Yangi test (POST) yoki yuborilmaganini saqlash (PUT). Yangi testga ID'ni klient beradi: tarmoq uzilib qayta
 * bosilsa, server oʻsha testni qaytaradi — ikkinchi test va ikkinchi xabar chiqmaydi.
 */
export function useSaveTest(draftId?: string) {
  const api = useApi();
  const refresh = useRefreshTests();
  return useMutation({
    mutationFn: ({ newId, ...req }: SaveOnlineTestRequest & { newId: string }) =>
      draftId
        ? api.request<OnlineTestView>(`/tests/${draftId}/online`, { method: 'PUT', body: req })
        : api.request<OnlineTestView>('/tests/online', {
            method: 'POST',
            body: { ...req, id: newId } satisfies CreateOnlineTestRequest,
          }),
    onSuccess: refresh,
  });
}

export function useSetTargets(id: string) {
  const api = useApi();
  const refresh = useRefreshTests();
  return useMutation({
    mutationFn: (body: TestTargets) =>
      api.request<OnlineTestView>(`/tests/${id}/targets`, { method: 'PUT', body }),
    onSuccess: refresh,
  });
}

/** Test tugagandan keyin kelgan natijalarni ota-onalarga yuborish. */
export function useSendResults(id: string) {
  const api = useApi();
  const refresh = useRefreshTests();
  return useMutation({
    mutationFn: () => api.request(`/tests/${id}/publish`, { method: 'POST', body: {} }),
    onSuccess: refresh,
  });
}
