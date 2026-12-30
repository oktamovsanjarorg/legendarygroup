import type { ParentConnectStudent } from '@lg/contracts';

/** «Hozirgina kirdi» shuncha vaqt turadi, keyin «Ota-onasi kutilmoqda». */
const FRESH_MS = 10_000;

export interface Visit {
  /** Oyna birinchi ochilganda allaqachon botda boʻlganlar — sanalmaydi. */
  before: Set<string>;
  /** Kirganlar: eng yangisi birinchi. */
  seen: { id: string; at: number }[];
}

export type Joined = ParentConnectStudent & {
  state: 'justNow' | 'waiting' | 'done' | 'parentOnly';
};

const visits = new Map<string, Visit>();
const isIn = (s: ParentConnectStudent) => s.onBot || s.parentOnBot;

/** Guruh boʻyicha eslab qolinadi: oynani yopib ochsa ham sanoq noldan boshlanmaydi. */
export function visitOf(groupId: string, first: readonly ParentConnectStudent[]): Visit {
  const old = visits.get(groupId);
  if (old) return old;
  const visit: Visit = { before: new Set(first.filter(isIn).map((s) => s.studentId)), seen: [] };
  visits.set(groupId, visit);
  return visit;
}

function stateOf(s: ParentConnectStudent, age: number): Joined['state'] {
  if (s.parentOnBot) return s.onBot ? 'done' : 'parentOnly';
  return age < FRESH_MS ? 'justNow' : 'waiting';
}

/** `now` — oxirgi javob vaqti. `total` — shu oynada kutilayotganlar (kirganlari bilan). */
export function liveList(
  visit: Visit,
  students: readonly ParentConnectStudent[],
  now: number,
): { total: number; joined: Joined[] } {
  const tracked = students.filter((s) => !visit.before.has(s.studentId));
  const byId = new Map(tracked.filter(isIn).map((s) => [s.studentId, s]));
  for (const id of byId.keys())
    if (!visit.seen.some((x) => x.id === id)) visit.seen.unshift({ id, at: now });
  const joined = visit.seen.flatMap(({ id, at }) => {
    const s = byId.get(id);
    return s ? [{ ...s, state: stateOf(s, now - at) }] : [];
  });
  return { total: tracked.length, joined };
}
