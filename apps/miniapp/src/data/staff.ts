import type {
  ApprovalRequest as ApiApproval,
  DirectorDashboardKpi,
  EnrollmentDto,
  PaymentSubmission,
  StudentDetail,
  StudentLedgerSummary,
} from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMe } from '../session/session.js';
import { useApi } from './deps.js';
import { paidRow } from './paid-months.js';
import { approvalRequest, queueItem, staffKpi, studentHit } from './staff-map.js';

/** Xodim (Director/Admin) Mini App'i (T-120). */
export function useStaffKpi(canDecide: boolean, enabled = true) {
  const api = useApi();
  return useQuery({
    queryKey: ['staff', 'kpi'],
    enabled,
    queryFn: async () =>
      staffKpi(await api.request<DirectorDashboardKpi>('/dashboard/director'), canDecide),
  });
}

/** MS-02 chek navbati: kutilayotganlar (eng eskisi birinchi), joriy chek rasmi (5 daq havola). */
export function useReviewQueue(index: number, meId: string) {
  const api = useApi();
  return useQuery({
    queryKey: ['staff', 'queue', index],
    queryFn: async () => {
      const list = await api.request<PaymentSubmission[]>(
        '/billing/submissions?status=pending_review',
      );
      const sorted = [...list].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      const current = sorted[Math.min(index, sorted.length - 1)];
      if (!current) return { item: null, total: 0, position: 0 };
      const image = current.fileId
        ? (await api.request<{ url: string }>(`/files/${current.fileId}/url`)).url
        : '';
      return {
        item: queueItem(current, sorted, image, meId),
        total: sorted.length,
        position: sorted.indexOf(current) + 1,
      };
    },
  });
}

/** Ko'rib chiqish: avval yumshoq lock (parallel tasdiqlashdan himoya, BR-14), keyin qaror. */
export function useReviewDecision() {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (
      d:
        | { id: string; kind: 'confirm'; amount: bigint }
        | { id: string; kind: 'reject'; reason: string },
    ) => {
      await api.request(`/billing/submissions/${d.id}/lock`, { method: 'POST' });
      return d.kind === 'confirm'
        ? api.request(`/billing/submissions/${d.id}/confirm`, {
            method: 'POST',
            body: { amount: d.amount.toString() },
          })
        : api.request(`/billing/submissions/${d.id}/reject`, {
            method: 'POST',
            body: { reason: d.reason },
          });
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ['staff'] }),
  });
}

export function useApprovals(enabled = true) {
  const api = useApi();
  return useQuery({
    queryKey: ['staff', 'approvals'],
    enabled,
    queryFn: async () =>
      (await api.request<ApiApproval[]>('/approvals?status=pending')).map(approvalRequest),
  });
}

export function useApproval(id: string) {
  const api = useApi();
  return useQuery({
    queryKey: ['staff', 'approvals', id],
    queryFn: async () => approvalRequest(await api.request<ApiApproval>(`/approvals/${id}`)),
  });
}

export function useDecideApproval(id: string) {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (d: { decision: 'approve' | 'reject'; note?: string }) =>
      api.request(`/approvals/${id}/decide`, { method: 'POST', body: d }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['staff'] }),
  });
}

/** Hisob yozilayotgan boʻlsa — shu oraliqda qayta soʻraladi. */
const PENDING_POLL_MS = 1500;

/** `billing.view` yoʻq xodimda hisob soʻralmaydi: karta ochiladi, puli koʻrinmaydi (T-626). */
export function useStudentCard(id: string) {
  const api = useApi();
  const canBill = useMe().permissions.includes('billing.view');
  return useQuery({
    queryKey: ['staff', 'student', id],
    // T-527: yangi oʻquvchining birinchi hisobi 1–2 soniyada yoziladi — qarz oʻzi chiqadi
    refetchInterval: (q) => (q.state.data?.billingPending ? PENDING_POLL_MS : false),
    queryFn: async () => {
      const [s, enrollments, ledger] = await Promise.all([
        api.request<StudentDetail>(`/students/${id}`),
        api.request<EnrollmentDto[]>(`/students/${id}/enrollments`),
        canBill ? api.request<StudentLedgerSummary>(`/billing/ledger/${id}/summary`) : null,
      ]);
      // Bugun amaldagi guruhlar (muzlatilgani ham — o'quvchi guruhda).
      const groups = enrollments
        .filter((e) => e.state === 'active' || e.state === 'frozen')
        .map((e) => e.group);
      return {
        hit: studentHit(
          { ...s, groups, frozen: false, guardian: null, course: null },
          -BigInt(ledger?.balance ?? '0'),
        ),
        billingPending: ledger?.billingPending ?? false,
        paid: ledger && paidRow(ledger.paidMonths),
        enrollments,
        student: s,
        archivedAt: s.archivedAt,
        guardians: s.guardians.map((g) => ({
          id: g.guardianId,
          isPrimary: g.isPrimary,
          notify: g.notify,
          name: g.fullName,
          relation: t.studentCard.relations[g.relation],
          phone: g.phone ?? '',
          telegramLinked: g.linked,
          botBlocked: g.botBlocked,
        })),
      };
    },
  });
}
