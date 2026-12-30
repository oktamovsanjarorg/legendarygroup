import type { AttendanceMark } from '@lg/ui-tg';

export interface RosterStudent {
  id: string;
  name: string;
  /** Oldindan aytilgan (FR-ATT-7) yoki muzlatilgan (BR-9): «Sababli» faqat shunda, oʻzi chiqadi. */
  preExcused?: boolean;
  /** Oldindan aytilgan sabab — ism tagida tayyor matn. */
  excusedNote?: string;
  /** BR-31a: «kelmadi» sababi — «Kasal, onasi aytdi» yoki «Sababi aytilmagan». */
  absentNote?: string;
  /** `false` — ota-ona botga ulanmagan: izoh unga bormaydi (36-band). */
  parentOnBot?: boolean;
}

export type Marks = Readonly<Record<string, AttendanceMark>>;

/** Boshlang'ich: oldindan sababli — "sababli", qolgan hamma — "keldi" (FR-ATT-2). */
export function initialMarks(students: readonly RosterStudent[], saved?: Marks): Marks {
  return Object.fromEntries(
    students.map((s) => [
      s.id,
      saved?.[s.id] ?? (s.preExcused ? { kind: 'excused' } : { kind: 'present' }),
    ]),
  );
}

/** Darsda boʻlgan: vaqtida yoki kechikib. Kelmaganga baho ham, izoh ham yoʻq (BR-31a). */
export const came = (m: AttendanceMark | undefined): boolean =>
  !m || m.kind === 'present' || m.kind === 'late';

/**
 * ✓ ↔ ✕. «Sababli»ni ustoz qoʻymaydi: u faqat oldindan aytganda ✕ oʻrnida turadi (FR-ATT-7).
 * Kechikish — ism oynasida.
 */
export function nextMark(m: AttendanceMark, preExcused = false): AttendanceMark {
  if (!came(m)) return { kind: 'present' };
  return { kind: preExcused ? 'excused' : 'absent' };
}

/** «Keldi» soni: kech qolgan ham kelgan. */
export const cameCount = (marks: Marks): number => Object.values(marks).filter(came).length;

const same = (a: AttendanceMark | undefined, b: AttendanceMark | undefined): boolean =>
  a?.kind === b?.kind && (a?.kind !== 'late' || b?.kind !== 'late' || a.minutes === b.minutes);

/** Nechta oʻquvchining belgisi oʻzgargan. */
export const changedCount = (base: Marks, current: Marks): number =>
  Object.keys(current).filter((id) => !same(base[id], current[id])).length;

/** Saqlanmagan o'zgarish bormi (closing confirmation, 11-ux §4.3). */
export const isDirty = (base: Marks, current: Marks): boolean => changedCount(base, current) > 0;

/** Kech qolish uchun tez tanlov (klaviaturasiz) — daqiqa. */
export const LATE_CHOICES = [5, 10, 15, 20, 30, 45] as const;
