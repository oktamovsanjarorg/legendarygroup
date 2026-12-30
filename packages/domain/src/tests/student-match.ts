import { nameKey, type NameKey, sameName, nameSimilarity } from './names.js';

/** Test roʻyxatidagi oʻquvchi; `codes` — faylda uchrashi mumkin boʻlgan hamma kodi (titul kodi, umumiy raqam). */
export interface MatchStudent {
  id: string;
  fullName: string;
  codes: readonly number[];
}

/** Test roʻyxatida yoʻq oʻquvchi: natijasi yoʻqolmasin, qayerda ekani aytiladi. */
export interface OutsideStudent extends MatchStudent {
  groups: readonly string[];
  archived: boolean;
  /** Xodim tasdiqlasa, testga qoʻshib yozish mumkin. */
  canAdd: boolean;
  /** Boshqa ustozning oʻquvchisi: ustoz saqlay olmaydi, guruhi ham aytilmaydi. */
  foreign?: boolean;
}

/** Nega tasdiqlash kerak: ism noaniq; kod va ism ikki xil odamniki; oʻquvchi test berilgan guruhda emas. */
export type SuggestReason = 'name' | 'code' | 'group';

export type RowMatch =
  | { type: 'matched'; by: 'code' | 'exact_name'; student: MatchStudent }
  | { type: 'suggested'; why: 'name' | 'code'; student: MatchStudent; similarity: number }
  | { type: 'outside'; student: OutsideStudent }
  | {
      type: 'unmatched';
      reason: 'STUDENT_NOT_FOUND' | 'AMBIGUOUS_NAME';
      /** Bir xil ismli oʻquvchilar: kod ajratmadi — xodimdan soʻraladi. */
      candidates?: MatchStudent[];
    };

export interface RowIdentity {
  code: number | null;
  name: string;
}

const SIMILAR = 0.65;

type Keyed<T> = { s: T; key: NameKey };
const keyed = <T extends MatchStudent>(list: readonly T[]): Keyed<T>[] =>
  list.map((s) => ({ s, key: nameKey(s.fullName) }));

const has = (code: number | null) => (x: Keyed<MatchStudent>) =>
  code !== null && x.s.codes.includes(code);

const unmatched = (
  reason: 'STUDENT_NOT_FOUND' | 'AMBIGUOUS_NAME',
  candidates?: readonly Keyed<MatchStudent>[],
): RowMatch => ({
  type: 'unmatched',
  reason,
  ...(candidates ? { candidates: candidates.map((x) => x.s) } : {}),
});

const suggest = (student: MatchStudent, why: 'name' | 'code', sim: number): RowMatch => ({
  type: 'suggested',
  why,
  student,
  similarity: Math.round(sim * 100) / 100,
});

/** Ismi eng oʻxshash oʻquvchi (`SIMILAR` dan past boʻlsa — hech kim). */
const closest = (inside: readonly Keyed<MatchStudent>[], key: NameKey) =>
  inside.reduce<{ s: MatchStudent; sim: number } | null>((best, x) => {
    const sim = nameSimilarity(key.sorted, x.key.sorted);
    return sim >= SIMILAR && sim > (best?.sim ?? 0) ? { s: x.s, sim } : best;
  }, null);

/** Test roʻyxatidan tashqarida shu ismli oʻquvchi: eski (arxiv) yozuvi ham boʻlsa — yangisi, koʻp boʻlsa — kodi mosi. */
function elsewhere(
  others: readonly Keyed<OutsideStudent>[],
  key: NameKey,
  code: number | null,
): RowMatch | null {
  const same = others.filter((x) => sameName(x.key, key));
  const active = same.filter((x) => !x.s.archived);
  const list = active.length > 0 ? active : same;
  const [one, ...more] = list.length === 1 ? list : list.filter(has(code));
  if (one && more.length === 0) return { type: 'outside', student: one.s };
  return list.length > 0 ? unmatched('AMBIGUOUS_NAME') : null;
}

/**
 * BR-35: fayl qatoridagi kod va ism **birga** solishtiriladi. Oʻzi yoziladigani — faqat aniq holat: kod va ism bir
 * odamniki, yoki bittasi yozilgan va u bitta odamga mos. Zid yoki noaniq boʻlsa — taklif, inson tasdiqlaydi.
 */
export function createStudentMatcher(
  roster: readonly MatchStudent[],
  outside: readonly OutsideStudent[] = [],
): (row: RowIdentity) => RowMatch {
  const inside = keyed(roster);
  const others = keyed(outside);

  const byCodeOnly = (code: number | null): RowMatch => {
    const [owner, ...more] = inside.filter(has(code));
    if (more.length > 0) return unmatched('AMBIGUOUS_NAME');
    return owner
      ? { type: 'matched', by: 'code', student: owner.s }
      : unmatched('STUDENT_NOT_FOUND');
  };

  const byExactName = (
    exact: readonly Keyed<MatchStudent>[],
    code: number | null,
    key: NameKey,
  ): RowMatch => {
    const [agreed, ...more] = exact.filter(has(code));
    if (agreed && more.length === 0) return { type: 'matched', by: 'code', student: agreed.s };
    const [only] = exact;
    if (exact.length !== 1 || !only) return unmatched('AMBIGUOUS_NAME', exact);
    const owners = [...inside, ...others].filter(has(code));
    return owners.length > 0 && !owners.some((o) => sameName(o.key, key))
      ? suggest(only.s, 'code', 1)
      : { type: 'matched', by: 'exact_name', student: only.s };
  };

  const byNearName = (code: number | null, key: NameKey): RowMatch => {
    const near = closest(inside, key);
    const owner = inside.find(has(code));
    if (!owner) return near ? suggest(near.s, 'name', near.sim) : unmatched('STUDENT_NOT_FOUND');
    const sim = nameSimilarity(key.sorted, owner.key.sorted);
    // Kodi mos, ismi biroz boshqacha yozilgan: yaxshi taklif, lekin aka-uka boʻlishi ham mumkin.
    if (sim >= SIMILAR) return suggest(owner.s, 'name', sim);
    return near ? suggest(near.s, 'code', near.sim) : suggest(owner.s, 'code', sim);
  };

  return ({ code, name }) => {
    const key = nameKey(name);
    if (!key.name) return byCodeOnly(code);
    const exact = inside.filter((x) => sameName(x.key, key));
    if (exact.length > 0) return byExactName(exact, code, key);
    return elsewhere(others, key, code) ?? byNearName(code, key);
  };
}
