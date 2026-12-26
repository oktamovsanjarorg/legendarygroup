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

/** Bosib almashtirilganda qoʻyiladigan kechikish — xabar chegarasidan (BR-10) past. */
export const LATE_DEFAULT_MIN = 10;

/**
 * Teginish: keldi → kelmadi → kechikdi → keldi. «Sababli»ni ustoz qoʻymaydi: u faqat oldindan
 * aytganlarda va «kelmadi» oʻrnida turadi (sababli → keldi → kechikdi → sababli).
 */
export function nextMark(m: AttendanceMark, preExcused = false): AttendanceMark {
  if (m.kind === 'present')
    return preExcused ? { kind: 'late', minutes: LATE_DEFAULT_MIN } : { kind: 'absent' };
  if (m.kind === 'absent') return { kind: 'late', minutes: LATE_DEFAULT_MIN };
  if (m.kind === 'late' && preExcused) return { kind: 'excused' };
  return { kind: 'present' };
}

/** "Keldi" soni: kech qolgan ham kelgan (MainButton "Saqlash (18/20 keldi)"). */
export const cameCount = (marks: Marks): number =>
  Object.values(marks).filter((m) => m.kind === 'present' || m.kind === 'late').length;

const same = (a: AttendanceMark | undefined, b: AttendanceMark | undefined): boolean =>
  a?.kind === b?.kind && (a?.kind !== 'late' || b?.kind !== 'late' || a.minutes === b.minutes);

/** Saqlanmagan o'zgarish bormi (closing confirmation, 11-ux §4.3). */
export const isDirty = (base: Marks, current: Marks): boolean =>
  Object.keys(current).some((id) => !same(base[id], current[id]));

/** Kech qolish uchun tez tanlov (klaviaturasiz) — daqiqa. */
export const LATE_CHOICES = [5, 10, 15, 20, 30, 45] as const;
