import type { EnrollmentDto } from '@lg/contracts';
import { tidyLabel } from '@lg/i18n';
import { useState } from 'react';
import { useMe } from '../session/session.js';
import type { StartRow } from '../screens/staff/pay.js';
import { suggestedAmount, usePayPreview } from './staff-pay.js';
import { useStudentCard } from './staff.js';

/** Kimdan toʻlov olinadi va qaysi sahifadan ochildi. */
export interface PayTarget {
  id: string;
  name: string;
  /** Roʻyxatdagi guruh — kelgan kuni shu guruhniki. */
  groupId?: string | undefined;
  /** Roʻyxatda koʻrilayotgan oy: shu oygacha qarz taklif qilinadi. */
  period?: string | undefined;
  /** `paid` — toʻlagan oʻquvchi (muddat va toʻlovlari); `ahead` — oldindan toʻlov. */
  view?: 'pay' | 'paid' | 'ahead' | undefined;
  /** Yordamchi yozib bergan summa. */
  draft?: bigint | undefined;
}

const isNow = (e: EnrollmentDto) => e.state === 'active' || e.state === 'frozen';

/** Kelgan kuni koʻrsatiladigan aʼzoliklar: shu guruhdagi, yoki hozirgilari, yoki oxirgisi. */
export function payEnrollments(all: readonly EnrollmentDto[], groupId?: string): EnrollmentDto[] {
  const last = (list: readonly EnrollmentDto[]) =>
    [...list].sort((a, b) => a.startDate.localeCompare(b.startDate)).slice(-1);
  const here = all.filter((e) => e.group.id === groupId);
  if (here.length > 0) return here.some(isNow) ? here.filter(isNow) : last(here);
  const now = all.filter(isNow);
  return now.length > 0 ? now : last(all);
}

/** Oʻquvchi kartasidan: guruhi, kelgan kunlari, sana tuzatish huquqi. */
export function usePayStudent(target: PayTarget, fixed: ReadonlySet<string>) {
  const card = useStudentCard(target.id);
  const canFix = useMe().permissions.includes('student.manage');
  const all = card.data?.enrollments ?? [];
  const enrollments = payEnrollments(all, target.groupId);
  const groups = enrollments.map((e) => tidyLabel(e.group.name));
  const starts: StartRow[] = enrollments.map((e) => ({
    id: e.id,
    group: tidyLabel(e.group.name),
    startDate: e.startDate,
    fixed: fixed.has(e.id),
  }));
  return {
    all,
    enrollments,
    starts,
    canFix,
    group: groups.join(', '),
    /** Yangi oʻquvchi: birinchi hisobi hali yozilyapti (T-527). */
    billingPending: card.data?.billingPending === true,
  };
}

/** Summa: tegilmaguncha serverdagi qarzdan chiqadi, yozilsa yoki oy bosilsa — oʻsha. */
export function usePayAmount(target: PayTarget, ahead: boolean, billingPending: boolean) {
  const [own, setOwn] = useState<{ value: bigint | null; typed: boolean } | null>(
    target.draft ? { value: target.draft, typed: true } : null,
  );
  const [held, setHeld] = useState(false);
  const base = usePayPreview(target.id, null, { billingPending });
  const suggested = base.data ? suggestedAmount(base.data, { period: target.period, ahead }) : null;
  const amount = own ? own.value : suggested;
  const forAmount = usePayPreview(target.id, amount, { enabled: base.isSuccess, billingPending });
  return {
    base,
    amount,
    typed: own?.typed ?? false,
    /** Yozilgan summaga muddat; kelguncha — qarz va oylar eski soʻrovdan. */
    until: forAmount.data?.until ?? null,
    checking: forAmount.isPlaceholderData || forAmount.isPending,
    /** Eng yangi hisob kelmaguncha toʻlov olinmaydi (hozirgina toʻlagan boʻlishi mumkin). */
    stale: !held && (!base.isSuccess || base.isFetching),
    error: base.error ?? forAmount.error,
    set: (value: bigint | null, typed: boolean) => {
      setHeld(false);
      setOwn({ value, typed });
    },
    /** Javob yoʻqoldi: summa qotadi va tugma ochiq — kalit oʻsha, ikkinchi toʻlov yozilmaydi. */
    hold: () => {
      setHeld(true);
      setOwn({ value: amount, typed: own?.typed ?? false });
    },
    reset: () => {
      setHeld(false);
      setOwn(null);
    },
  };
}
