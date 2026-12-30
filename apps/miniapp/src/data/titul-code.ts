import {
  type SetStudentTeacherCodeRequest,
  type StudentTeacherCodes,
  TEACHER_CODE_MAX,
  type TeacherCodeSuggestion,
} from '@lg/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { useDebounced } from '../desk/desk-data.js';
import { useApi } from './deps.js';

/** Formadagi «Titul kodi» (T-554): tizim taklif qiladi, xodim xohlasa oʻzgartiradi. */
export interface TitulCode {
  /** Maydondagi yozuv: tegilmagan boʻlsa — tayyor kod. */
  text: string;
  state: 'loading' | 'ready' | 'own' | 'typed' | 'taken' | 'bad' | 'full' | 'noTeacher' | 'unknown';
  /** Band kodning egasi. */
  takenBy: string | null;
  /** Tayyor (yoki oʻquvchida bor) kod. */
  code: number | null;
  onText: (text: string) => void;
}

/** Yozuv → kod: boʻsh — `null`, notoʻgʻri — `undefined`. */
export function parseTitulCode(text: string): number | null | undefined {
  if (text === '') return null;
  const n = Number(text);
  return Number.isInteger(n) && n >= 1 && n <= TEACHER_CODE_MAX ? n : undefined;
}

type Typed = Pick<TitulCode, 'takenBy'> & { code: number | null | undefined };

const readyCode = (s: TeacherCodeSuggestion | undefined) => s?.current ?? s?.suggested ?? null;

function stateOf(
  answer: { data: TeacherCodeSuggestion | undefined; isError: boolean },
  typed: Typed,
): TitulCode['state'] {
  const base = answer.data;
  if (!base) return answer.isError ? 'unknown' : 'loading';
  if (!base.teacher) return 'noTeacher';
  if (typed.code === undefined) return 'bad';
  if (typed.code !== null) return typed.takenBy ? 'taken' : 'typed';
  if (base.current !== null) return 'own';
  return base.suggested === null ? 'full' : 'ready';
}

/** Boʻsh (yoki oʻquvchida bor) kod; `code` — xodim yozgani boʻshmi. */
function useSuggestion(p: {
  groupId: string;
  studentId: string | undefined;
  code: number | null;
  enabled: boolean;
}) {
  const api = useApi();
  const { groupId, studentId, code } = p;
  return useQuery({
    queryKey: ['staff', 'titul-code', groupId, studentId ?? '', code],
    queryFn: () => {
      const q = new URLSearchParams({ groupId });
      if (studentId) q.set('studentId', studentId);
      if (code !== null) q.set('code', String(code));
      return api.request<TeacherCodeSuggestion>(`/teacher-codes/suggestion?${q}`);
    },
    enabled: p.enabled && groupId !== '',
    staleTime: 0,
  });
}

/** Yozilgan kod band boʻlsa — kimniki va oʻrniga boʻsh kod. */
function useTaken(groupId: string, studentId: string | undefined, code: number | null) {
  const settled = useDebounced(code, 300);
  const check = useSuggestion({ groupId, studentId, code: settled, enabled: settled !== null });
  const answer = settled === code ? check.data : undefined;
  return { takenBy: answer?.takenBy ?? null, free: answer?.suggested ?? null };
}

/**
 * Tegilmagan (yoki tayyor kodning oʻzi yozilgan) boʻlsa serverga kod yuborilmaydi — ikki xodim bir
 * vaqtda qoʻshsa, server keyingi boʻsh kodni oʻzi beradi.
 */
export function useTitulCode(groupId: string, studentId?: string) {
  const [typed, setTyped] = useState<{ groupId: string; text: string } | null>(null);
  const base = useSuggestion({ groupId, studentId, code: null, enabled: true });
  const own = readyCode(base.data);
  // Boshqa guruh tanlansa — boshqa ustoz: yozilgan kod oʻsha guruhda qoladi.
  const mine = typed?.groupId === groupId ? typed.text : null;
  const parsed = parseTitulCode(mine ?? '');
  const code = parsed === own ? null : parsed;
  const { takenBy, free } = useTaken(groupId, studentId, code ?? null);
  const state = stateOf(base, { code, takenBy });
  const view: TitulCode = {
    text: mine ?? String(own ?? ''),
    state,
    takenBy,
    code: takenBy ? free : own,
    onText: (text) => setTyped({ groupId, text: text.replace(/\D/g, '').slice(0, 3) }),
  };
  return {
    view: groupId === '' ? null : view,
    /** Saqlab boʻlmaydi: kod band yoki notoʻgʻri. */
    blocked: state === 'taken' || state === 'bad',
    /** Serverga: faqat xodim oʻzgartirgan boʻlsa. */
    teacherCode: code ?? undefined,
    reset: () => setTyped(null),
  };
}

/**
 * Saqlangach kod shu oʻquvchiniki boʻladi va server uni «band» deydi. `hold` (saqlanyapti yoki
 * qoʻshildi) paytida forma saqlangan kodni koʻrsatib turadi.
 */
export function useHeldCode<T extends { view: TitulCode | null }>(titul: T, hold: boolean): T {
  const { view } = titul;
  const last = useRef(view);
  useEffect(() => {
    if (!hold) last.current = view;
  });
  return hold ? { ...titul, view: last.current } : titul;
}

/** Kartadagi kodlar: oʻquvchining har bir ustozida (ustoz — faqat oʻzinikini koʻradi). */
export function useStudentCodes(studentId: string) {
  const api = useApi();
  return useQuery({
    queryKey: ['staff', 'student-codes', studentId],
    queryFn: () => api.request<StudentTeacherCodes>(`/students/${studentId}/teacher-codes`),
  });
}

export function useSetStudentCode(studentId: string) {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: SetStudentTeacherCodeRequest) =>
      api.request<StudentTeacherCodes>(`/students/${studentId}/teacher-codes`, {
        method: 'PUT',
        body,
      }),
    onSettled: () => qc.invalidateQueries({ queryKey: ['staff'] }),
  });
}
