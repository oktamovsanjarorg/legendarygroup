import type { PaymentSubmission, PublicSettings } from '@lg/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Submission } from '../screens/guardian/submission.js';
import { useApi } from './deps.js';
import { addDays } from './time.js';

/** Markaz kartasi (FR-PAY-3): asosiy karta, bo'lmasa birinchisi. */
export function usePaymentCard() {
  const api = useApi();
  return useQuery({
    queryKey: ['settings', 'public'],
    queryFn: async () => {
      const s = await api.request<PublicSettings>('/settings/public');
      const card = s.paymentCards.find((c) => c.isPrimary) ?? s.paymentCards[0];
      return card ? { number: card.cardNumber, holder: card.holderName } : null;
    },
  });
}

export const toSubmission = (s: PaymentSubmission): Submission => ({
  childName: s.studentName ?? '',
  amount: BigInt(s.amountClaimed),
  sentAt: new Date(s.createdAt),
  status:
    s.status === 'confirmed'
      ? { kind: 'confirmed', receiptNo: s.receiptNumber ?? '' }
      : s.status === 'rejected'
        ? { kind: 'rejected', reason: s.rejectReason ?? '' }
        : { kind: 'pending_review' },
});

/** MG-03 chek yuborish (T-206): fayl allaqachon yuklangan (`fileId`). */
export function useSubmitReceipt() {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { studentId: string; amount: bigint; comment: string; fileId: string }) =>
      api.request<PaymentSubmission>('/billing/submissions', {
        method: 'POST',
        body: {
          studentId: v.studentId,
          amountClaimed: v.amount.toString(),
          comment: v.comment || undefined,
          fileId: v.fileId,
        },
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['guardian', 'submissions'] }),
  });
}

export function useMySubmission(id: string) {
  const api = useApi();
  return useQuery({
    queryKey: ['guardian', 'submissions', id],
    queryFn: async () => {
      const list = await api.request<PaymentSubmission[]>('/billing/submissions/my');
      const s = list.find((x) => x.id === id);
      return s ? { submission: toSubmission(s), studentId: s.studentId } : null;
    },
  });
}

/** MG-08 "kela olmaydi" (FR-ATT-7): bugun yoki ertaga. */
export function useSendAbsence(today: string) {
  const api = useApi();
  return useMutation({
    mutationFn: (v: { childId: string; day: 'today' | 'tomorrow'; reason: string }) =>
      api.request('/attendance/absence-notices', {
        method: 'POST',
        body: {
          studentId: v.childId,
          date: v.day === 'today' ? today : addDays(today, 1),
          reason: v.reason,
        },
      }),
  });
}
