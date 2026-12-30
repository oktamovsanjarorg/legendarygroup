import type { CreatePaymentInput, PaymentDetail, PaymentPreview } from '@lg/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useApi } from './deps.js';
import { dropPayKey, isKeyConflict, isLostAnswer, payKey } from './pay-key.js';

/** Oy tugmasi (T-529, BR-40) — summalar serverdan, UI pul hisoblamaydi. */
export interface PayMonth {
  period: string;
  from: string;
  until: string;
  /** Hisobi yozilgan qarz oy; aks holda oldindan to'lash. */
  billed: boolean;
  /** Shu oyning o'ziga qolgan summa. */
  left: bigint;
  /** Shu oygacha hammasini yopadigan summa (BR-12). */
  toClose: bigint;
}

export interface PayPreview {
  debt: bigint;
  /** Kiritilgan summa yopadigan muddat oxiri; bir kunga ham yetmasa — `null`. */
  until: string | null;
  /** Hozir qaysi kungacha toʻlangan. */
  paidUntil: string | null;
  monthlyPrice: bigint;
  months: readonly PayMonth[];
}

/** API (pul — string) → ekran (bigint). */
export const payPreview = (p: PaymentPreview): PayPreview => ({
  debt: BigInt(p.debt),
  until: p.coverage.until,
  paidUntil: p.coverage.paidUntil,
  monthlyPrice: BigInt(p.coverage.monthlyPrice),
  months: p.coverage.months.map((m) => ({
    ...m,
    left: BigInt(m.left),
    toClose: BigInt(m.toClose),
  })),
});

/**
 * Oyna ochilganda taklif qilinadigan summa. `period` — roʻyxatda koʻrilayotgan oy: shu oygacha
 * hamma qarz (BR-12); aks holda butun qarz. Qarz yoʻq — boʻsh: hozirgina toʻlagan odamdan
 * bilmasdan ikkinchi marta olinmasin. `ahead` — oldindan toʻlov soʻralgan: birinchi oldindan oy.
 */
export function suggestedAmount(
  p: PayPreview,
  o: { period?: string | undefined; ahead?: boolean | undefined } = {},
): bigint | null {
  if (o.ahead) return p.months.find((m) => !m.billed)?.toClose ?? null;
  const upTo = p.months.filter((m) => m.billed && o.period && m.period <= o.period).at(-1);
  if (upTo) return upTo.toClose;
  return p.debt > 0n ? p.debt : null;
}

/**
 * BR-12 taqsimoti — server hisoblaydi; summa yo'q bo'lsa 0 (faqat qarz va oylar).
 * `billingPending` kalitda: birinchi hisob yozilgach (T-527) qarz oʻzi yangilanadi.
 * Har ochilganda qayta soʻraladi: eski qarz ustiga ikkinchi toʻlov olinmasin.
 */
export function usePayPreview(
  studentId: string,
  amount: bigint | null,
  o: { enabled?: boolean; billingPending: boolean },
) {
  const api = useApi();
  return useQuery({
    queryKey: ['billing', 'preview', studentId, String(amount ?? 0n), o.billingPending],
    queryFn: async () =>
      payPreview(
        await api.request<PaymentPreview>(
          `/billing/payments/preview?${new URLSearchParams({
            studentId,
            amount: String(amount ?? 0n),
          }).toString()}`,
        ),
      ),
    enabled: o.enabled ?? true,
    staleTime: 0,
    refetchOnMount: 'always',
    placeholderData: (prev) => prev,
  });
}

export const PAY_MUTATION = ['pay'] as const;

/**
 * To'lov yaratish (BR-11). Kalit faqat toʻlov oʻtgach yoki server «bu kalit band» degach
 * almashadi; tarmoq xatosida qoladi — qayta bosish oʻsha toʻlovni qaytaradi.
 */
export function useCreatePayment() {
  const api = useApi();
  const qc = useQueryClient();
  /** `keepPreview` — ochiq oynadagi hisob joyida qoladi: xodim oʻsha summani qayta bosadi. */
  const refresh = (keepPreview = false) => {
    void qc.invalidateQueries({
      queryKey: ['billing'],
      predicate: (q) => !(keepPreview && q.queryKey[1] === 'preview'),
    });
    void qc.invalidateQueries({ queryKey: ['staff'] });
  };
  return useMutation({
    mutationKey: PAY_MUTATION,
    // Internet yoʻq — kutib turmaydi: darrov xato, qayta bosish xodimda (kalit oʻsha)
    networkMode: 'always',
    mutationFn: (body: CreatePaymentInput) =>
      api.request<PaymentDetail>('/billing/payments', {
        method: 'POST',
        body,
        headers: { 'idempotency-key': payKey(body.studentId) },
      }),
    onError: (error, { studentId }) => {
      if (isKeyConflict(error)) dropPayKey(studentId);
      refresh(isLostAnswer(error));
    },
    onSuccess: (_payment, { studentId }) => {
      dropPayKey(studentId);
      refresh();
    },
  });
}
