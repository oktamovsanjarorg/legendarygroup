import type { CreateStudentRequest, GroupListItem, StudentDetail } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useApi } from './deps.js';

const m = t.staffNewForm;

export interface NewStudentForm {
  fullName: string;
  /** `YYYY-MM-DD` yoki bo'sh (FR-STU-1). */
  birthDate: string;
  phone: string;
  guardianName: string;
  guardianPhone: string;
  groupId: string;
  startDate: string;
}

export const emptyNewStudent = (today: string): NewStudentForm => ({
  fullName: '',
  birthDate: '',
  phone: '',
  guardianName: '',
  guardianPhone: '',
  groupId: '',
  startDate: today,
});

const phoneOk = (v: string) => v.replace(/\D/g, '').length >= 9;

export type NewStudentProblems = Partial<
  Record<'fullName' | 'phone' | 'birthDate' | 'guardianPhone' | 'startDate', string>
>;

/**
 * T-226 (Q-132): ism-familiya + telefon — zarur va yetarli. Guruh ixtiyoriy (tanlansa — kelgan
 * sana). Ota-ona — kartadagi havola orqali; lid/yordamchi toʻldirgan ota-ona raqami ham oʻtadi.
 * T-527: natija — maydon → nima yetishmaydi; boʻsh obyekt — saqlash mumkin.
 */
export function newStudentProblems(f: NewStudentForm, today: string): NewStudentProblems {
  const out: NewStudentProblems = {};
  if (f.fullName.trim().length < 3) out.fullName = m.needName;
  if (!phoneOk(f.phone) && !phoneOk(f.guardianPhone)) out.phone = m.needPhone;
  if (f.birthDate !== '' && f.birthDate >= today) out.birthDate = m.badBirthDate;
  if (f.guardianName.trim() !== '' && f.guardianPhone.trim() === '')
    out.guardianPhone = m.needGuardianPhone;
  if ((f.groupId !== '' && f.startDate === '') || f.startDate > today)
    out.startDate = m.badStartDate;
  return out;
}

export const newStudentValid = (f: NewStudentForm, today: string): boolean =>
  Object.keys(newStudentProblems(f, today)).length === 0;

export interface EnrollExtra {
  /** Faqat «Toʻliq oy» tanlansa (T-532). */
  firstMonthFull?: boolean;
  /** Faqat xodim titul kodini oʻzgartirsa (T-554) — aks holda server oʻzi beradi. */
  teacherCode?: number | undefined;
}

/** Guruh va kelgan sana; qoʻshimchalar — faqat standartdan farq qilsa. */
export const enrollmentOf = (
  f: Pick<NewStudentForm, 'groupId' | 'startDate'>,
  { firstMonthFull, teacherCode }: EnrollExtra,
) => ({
  groupId: f.groupId,
  startDate: f.startDate,
  ...(firstMonthFull ? { firstMonthFull } : {}),
  ...(teacherCode === undefined ? {} : { teacherCode }),
});

/** Ekran → API (Q-97): bitta so'rov — o'quvchi, ota-ona, guruh. */
export function newStudentRequest(
  f: NewStudentForm,
  allowDuplicate: boolean,
  extra: EnrollExtra = {},
): CreateStudentRequest {
  const gPhone = f.guardianPhone.trim();
  const gName = f.guardianName.trim() || `${f.fullName.trim()} ota-onasi`;
  return {
    fullName: f.fullName.trim(),
    ...(f.birthDate ? { birthDate: f.birthDate } : {}),
    phone: f.phone.trim() || null,
    guardians: gPhone
      ? [{ fullName: gName, phone: gPhone, relation: 'guardian', isPrimary: true }]
      : [],
    ...(f.groupId ? { enrollment: enrollmentOf(f, extra) } : {}),
    allowDuplicate,
  };
}

/** Yozish mumkin bo'lgan guruhlar (yakunlanmaganlar — server standarti). */
export function useOpenGroups() {
  const api = useApi();
  return useQuery({
    queryKey: ['staff', 'groups'],
    queryFn: () => api.request<GroupListItem[]>('/groups'),
  });
}

export function useCreateStudent() {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateStudentRequest) =>
      api.request<StudentDetail>('/students', { method: 'POST', body }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['staff'] }),
  });
}
