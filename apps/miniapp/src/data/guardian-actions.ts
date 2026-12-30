import type { PaymentSubmission, PublicSettings } from '@lg/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Submission } from '../screens/guardian/submission.js';
import { useApi } from './deps.js';

/** Markazning ochiq maʼlumotlari: kartalar, telefon, manzil. */
function usePublicSettings<T>(select: (s: PublicSettings) => T, enabled = true) {
  const api = useApi();
  return useQuery({
    queryKey: ['settings', 'public'],
    enabled,
    queryFn: () => api.request<PublicSettings>('/settings/public'),
    select,
  });
}

/** Markaz kartasi (FR-PAY-3): asosiy karta, bo'lmasa birinchisi. */
export const usePaymentCard = () =>
  usePublicSettings((s) => {
    const card = s.paymentCards.find((c) => c.isPrimary) ?? s.paymentCards[0];
    return card ? { number: card.cardNumber, holder: card.holderName } : null;
  });

/** Markaz nomi, telefoni va manzili — «Markaz bilan bogʻlanish» oynasi ochilganda soʻraladi. */
export const useCenterInfo = (enabled: boolean) => usePublicSettings((s) => s.centerInfo, enabled);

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
