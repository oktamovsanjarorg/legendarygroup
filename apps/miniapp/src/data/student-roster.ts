import type { GroupListItem, StudentListRow, StudentSort } from '@lg/contracts';
import { compareUz, normalizeUz, tidyLabel } from '@lg/i18n';
import { shortNames } from './student-pages.js';

/** «Oʻquvchilar» sahifasi (MS-04): roʻyxat bir marta olinadi, ajratish va sanash — shu yerda. */
export interface RosterStudent {
  id: string;
  code: string;
  name: string;
  /** Asosiy ota-onasi, keyin oʻzi. */
  phones: readonly string[];
  groups: readonly { id: string; name: string }[];
  course: string | null;
  frozen: boolean;
  archived: boolean;
  /** Oʻzi botda. */
  onBot: boolean;
  /** Birorta ota-onasi botda. */
  parentOnBot: boolean;
}

export const rosterStudent = (s: StudentListRow): RosterStudent => ({
  id: s.id,
  code: `LG-${s.code}`,
  name: s.fullName,
  phones: [s.guardian?.phone, s.phone].filter((p): p is string => Boolean(p)),
  groups: s.groups.map((g) => ({ id: g.id, name: tidyLabel(g.name) })),
  course: s.course,
  frozen: s.frozen,
  archived: s.archivedAt !== null,
  onBot: s.telegram ?? false,
  parentOnBot: s.guardianTelegram ?? false,
});

export interface Debt {
  amount: bigint;
  /** Muddatidan necha kun oʻtgan. */
  days: number;
}
export type Debts = ReadonlyMap<string, Debt>;

export const ROSTER_MARKS = ['debt', 'noParent', 'noGroup'] as const;
export type RosterMark = (typeof ROSTER_MARKS)[number];
export const ROSTER_SORTS = ['name', 'debt', 'course', 'code', 'newest'] as const;
export type RosterSort = (typeof ROSTER_SORTS)[number];

export interface RosterFilters {
  q: string;
  /** `null` — hamma guruh. */
  groupId: string | null;
  /** Fan (`fanOptions` dagi `id`); `null` — hammasi. */
  fan: string | null;
  /** Bir nechtasi birga: qarzdor va ota-onasi botda yoʻq. */
  marks: readonly RosterMark[];
  sort: RosterSort;
  archived: boolean;
}

export const ROSTER_START: RosterFilters = {
  q: '',
  groupId: null,
  fan: null,
  marks: [],
  sort: 'name',
  archived: false,
};

/** Tartibni server beradi; «Qarzi koʻp» — ism tartibidan, qurilmada. */
export const serverSort = (sort: RosterSort): StudentSort => (sort === 'debt' ? 'name' : sort);

const digitsOf = (text: string) => text.replace(/\D/g, '');

/** Raqam yozilganmi: kod yoki telefon qidirilyapti. */
export const isNumberSearch = (q: string): boolean =>
  /\d/.test(q) && !/\p{L}/u.test(q.replace(/^\s*lg/i, ''));

/** Ism (soʻzlar tartibi va apostrof farqsiz), kod («10012», «LG-10012») yoki telefon boʻlagi. */
export function matchesSearch(s: RosterStudent, q: string): boolean {
  if (!isNumberSearch(q)) {
    const name = normalizeUz(s.name);
    return normalizeUz(q)
      .split(/\s+/)
      .every((word) => name.includes(word));
  }
  const digits = digitsOf(q);
  if (digitsOf(s.code).startsWith(digits)) return true;
  return digits.length >= 4 && s.phones.some((p) => digitsOf(p).includes(digits));
}

const MARK: Record<RosterMark, (s: RosterStudent, debts: Debts | undefined) => boolean> = {
  debt: (s, debts) => debts?.has(s.id) ?? false,
  noParent: (s) => !s.parentOnBot,
  noGroup: (s) => s.groups.length === 0,
};

type GroupLike = Pick<GroupListItem, 'id' | 'subject' | 'course'>;

export interface FanOption {
  id: string;
  name: string;
  groupIds: readonly string[];
}

/** Fan — guruhdagi «Fan» yorligʻi; birorta guruhda yozilmagan boʻlsa — kurslar. Bittasi filtr emas. */
export function fanOptions(groups: readonly GroupLike[]): FanOption[] {
  const labelled = groups.some((g) => tidyLabel(g.subject ?? ''));
  const out = new Map<string, { id: string; name: string; groupIds: string[] }>();
  for (const g of groups) {
    const name = labelled ? tidyLabel(g.subject ?? '') : tidyLabel(g.course.name);
    if (!name) continue;
    const id = labelled ? normalizeUz(name) : g.course.id;
    const seen = out.get(id);
    if (seen) seen.groupIds.push(g.id);
    else out.set(id, { id, name, groupIds: [g.id] });
  }
  if (!labelled && out.size < 2) return [];
  return [...out.values()].sort((a, b) => compareUz(a.name, b.name));
}

export interface GroupPill {
  id: string;
  /** «9-A»; ikki guruhda bir xil chiqsa — toʻliq nomi. */
  short: string;
  count: number;
}

/** Oʻquvchisi bor guruhlar, 1, 2, … 10 tartibida. */
export function groupPills(students: readonly RosterStudent[]): GroupPill[] {
  const seen = new Map<string, { id: string; name: string; count: number }>();
  for (const g of students.flatMap((s) => s.groups)) {
    const old = seen.get(g.id);
    if (old) old.count += 1;
    else seen.set(g.id, { ...g, count: 1 });
  }
  const list = [...seen.values()].sort((a, b) => compareUz(a.name, b.name));
  const shorts = shortNames(list.map((g) => g.name));
  return list.map((g, i) => ({ id: g.id, short: shorts[i] ?? g.name, count: g.count }));
}

export interface RosterInput {
  students: readonly RosterStudent[];
  /** `undefined` — hali kelmadi yoki koʻrish ruxsati yoʻq. */
  debts: Debts | undefined;
  /** Server toʻliq telefon boʻyicha topganlari (ikkinchi ota-onaning raqami roʻyxatda yoʻq). */
  byPhone: ReadonlySet<string>;
  fans: readonly FanOption[];
}

export interface RosterView {
  shown: RosterStudent[];
  groups: GroupPill[];
  /** Hamma guruh boʻyicha (qidiruv va fan bilan). */
  total: number;
  /** Tanlangan guruh ichida nechta; «Guruhsiz» — doim hammasi. */
  marks: Record<RosterMark, number>;
  /** Hamma guruhlarning qisqa nomi (`id` → «9-A»). */
  shorts: ReadonlyMap<string, string>;
}

const byDebt = (debts: Debts | undefined) => (a: RosterStudent, b: RosterStudent) => {
  const diff = (debts?.get(b.id)?.amount ?? 0n) - (debts?.get(a.id)?.amount ?? 0n);
  return diff > 0n ? 1 : diff < 0n ? -1 : 0;
};

/** Filtrlar bitta joyda: sonlar va roʻyxat har doim bir-biriga mos. */
export function rosterView(input: RosterInput, f: RosterFilters): RosterView {
  const { students, debts, byPhone, fans } = input;
  const q = f.q.trim();
  const fan = fans.find((x) => x.id === f.fan);
  const base = students.filter(
    (s) =>
      (!q || byPhone.has(s.id) || matchesSearch(s, q)) &&
      (!fan || s.groups.some((g) => fan.groupIds.includes(g.id))),
  );
  const inGroup = f.groupId ? base.filter((s) => s.groups.some((g) => g.id === f.groupId)) : base;
  const count = (list: readonly RosterStudent[], mark: RosterMark) =>
    list.filter((s) => MARK[mark](s, debts)).length;
  const shown = inGroup.filter((s) => f.marks.every((m) => MARK[m](s, debts)));
  const all = groupPills(students);
  const counts = new Map(groupPills(base).map((g) => [g.id, g.count]));
  return {
    shown: f.sort === 'debt' ? shown.sort(byDebt(debts)) : shown,
    groups: all
      .filter((g) => !fan || fan.groupIds.includes(g.id))
      .map((g) => ({ ...g, count: counts.get(g.id) ?? 0 })),
    total: base.length,
    marks: {
      debt: count(inGroup, 'debt'),
      noParent: count(inGroup, 'noParent'),
      noGroup: count(base, 'noGroup'),
    },
    shorts: new Map(all.map((g) => [g.id, g.short])),
  };
}

/** Guruh va «Guruhsiz» birga boʻlmaydi: biri tanlansa, ikkinchisi oʻchadi. */
export const pickGroup = (f: RosterFilters, groupId: string | null): RosterFilters => ({
  ...f,
  groupId,
  marks: groupId ? f.marks.filter((m) => m !== 'noGroup') : f.marks,
});

export function toggleMark(f: RosterFilters, mark: RosterMark): RosterFilters {
  if (f.marks.includes(mark)) return { ...f, marks: f.marks.filter((m) => m !== mark) };
  const next = { ...f, marks: [...f.marks, mark] };
  return mark === 'noGroup' ? { ...next, groupId: null, fan: null } : next;
}

/** Fan almashsa guruh tozalanadi (boshqa fandagi guruh qolib ketmasin). */
export const pickFan = (f: RosterFilters, fan: string | null): RosterFilters => ({
  ...pickGroup(f, null),
  fan,
  marks: fan ? f.marks.filter((m) => m !== 'noGroup') : f.marks,
});

/** Arxiv doim toʻliq ochiladi: oʻqiyotganlar uchun qoʻyilgan tanlov uni boʻsh koʻrsatmasin. */
export const pickArchive = (f: RosterFilters, archived: boolean): RosterFilters => ({
  ...ROSTER_START,
  q: f.q,
  sort: f.sort,
  archived,
});

/** Filtr belgisidagi son: sahifaning oʻzida koʻrinmaydigan tanlovlar. */
export const hiddenFilters = (f: RosterFilters): number =>
  Number(f.archived) + Number(f.fan !== null) + Number(f.sort !== 'name');
