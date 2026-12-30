import { alikeNames, oneTypo } from './name-distance.js';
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

/** Nega tasdiqlash kerak: ism boshqacha; kod boshqa bolaniki; `group` — endi chiqmaydi (eski javoblar uchun). */
export type SuggestReason = 'name' | 'code' | 'group';

export type RowMatch =
  | { type: 'matched'; by: 'code' | 'exact_name' | 'near'; student: MatchStudent }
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
/** Bitta harf xatosida keyingi nomzod shuncha orqada qolsa — aniq. */
const CLEAR = 0.08;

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

type Scored = { x: Keyed<MatchStudent>; sim: number };

const score = (list: readonly Keyed<MatchStudent>[], key: NameKey): Scored[] =>
  list.map((x) => ({ x, sim: nameSimilarity(key.name, x.key.name) }));

/** Ismi eng oʻxshashi (`SIMILAR` dan past boʻlsa — hech kim). */
const closest = (list: readonly Scored[]): Scored | null =>
  list.reduce<Scored | null>(
    (best, c) => (c.sim >= SIMILAR && c.sim > (best?.sim ?? 0) ? c : best),
    null,
  );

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

interface Pool {
  /** Saqlasa boʻladigan hamma faol oʻquvchi — guruhidan qatʼi nazar. */
  open: readonly Keyed<MatchStudent>[];
  /** Arxivdagilar va boshqa ustoznikilar: yozilmaydi. */
  closed: readonly Keyed<OutsideStudent>[];
}

/** Ism aynan shunday: bitta bola boʻlsa — kodidan qatʼi nazar; bir nechtasini kod yoki otasining ismi ajratadi. */
function byExactName(
  p: Pool,
  exact: readonly Keyed<MatchStudent>[],
  code: number | null,
  key: NameKey,
): RowMatch {
  const [agreed, ...more] = exact.filter(has(code));
  if (agreed && more.length === 0) return { type: 'matched', by: 'code', student: agreed.s };
  const fathers =
    exact.length > 1 && key.father ? exact.filter((x) => x.key.father === key.father) : [];
  const [only, ...rest] = fathers.length === 1 ? fathers : exact;
  if (!only || rest.length > 0) return unmatched('AMBIGUOUS_NAME', exact);
  // Kod boshqa ustozdagi adashiniki boʻlsa — fayl oʻsha bola haqida boʻlishi mumkin.
  const namesake = p.closed.some((o) => !o.s.archived && has(code)(o) && sameName(o.key, key));
  return namesake
    ? suggest(only.s, 'code', 1)
    : { type: 'matched', by: 'exact_name', student: only.s };
}

/** Kod mos va ism oʻxshash, undan yaqinroq (yoki teng) boshqa bola yoʻq. */
function ownerFits(all: readonly Scored[], owner: Scored | null, key: NameKey): boolean {
  if (!owner || owner.sim < SIMILAR || !alikeNames(key, owner.x.key)) return false;
  return all.every((c) => c.x === owner.x || c.sim < owner.sim);
}

/** Bitta harf xato va boshqalardan aniq ajralib turgan yagona bola. */
function typoOf(all: readonly Scored[], key: NameKey): Scored | null {
  const [one, ...more] = all.filter((c) => oneTypo(key, c.x.key));
  if (!one || more.length > 0) return null;
  return all.every((c) => c === one || c.sim <= one.sim - CLEAR) ? one : null;
}

/** Aniq emas — inson tasdiqlaydi. */
function ask(near: Scored | null, owner: Scored | null): RowMatch {
  if (near && (!owner || near.sim > owner.sim))
    return suggest(near.x.s, owner ? 'code' : 'name', near.sim);
  return owner ? suggest(owner.x.s, 'name', owner.sim) : unmatched('STUDENT_NOT_FOUND');
}

function byNearName(p: Pool, code: number | null, key: NameKey): RowMatch {
  const open = score(p.open, key);
  const all = [...open, ...score(p.closed, key)];
  const owners = open.filter((c) => has(code)(c.x));
  const owner = owners.reduce<Scored | null>(
    (best, c) => (!best || c.sim > best.sim ? c : best),
    null,
  );
  if (owner && ownerFits(all, owner, key))
    return { type: 'matched', by: 'code', student: owner.x.s };
  const typo = typoOf(all, key);
  if (!typo || !open.includes(typo)) return ask(closest(open), owner);
  if (owner && owner !== typo) return suggest(typo.x.s, 'code', typo.sim);
  return { type: 'matched', by: 'near', student: typo.x.s };
}

/**
 * BR-35: fayl qatoridagi kod va ism **birga** solishtiriladi; hamma faol oʻquvchi guruhidan qatʼi nazar bitta
 * qidiruvda. Oʻzi yoziladi: ism bir xil va bitta bolaniki; kod mos va ism oʻxshash; ism bitta harf xato va aniq.
 * Chindan noaniq boʻlsa — taklif, inson tasdiqlaydi.
 */
export function createStudentMatcher(
  roster: readonly MatchStudent[],
  outside: readonly OutsideStudent[] = [],
): (row: RowIdentity) => RowMatch {
  const listed = keyed(roster);
  const others = keyed(outside);
  // Hech qaysi guruhda boʻlmagani — tashqarida qoladi: ismi aynan boʻlsa ham xodim tasdiqlaydi.
  const joinable = (x: Keyed<OutsideStudent>) =>
    x.s.canAdd && !x.s.archived && !x.s.foreign && x.s.groups.length > 0;
  const pool: Pool = {
    open: [...listed, ...others.filter(joinable)],
    closed: others.filter((x) => !joinable(x)),
  };

  // Ismsiz qator: kod faqat test roʻyxatidan qidiriladi — boshqa guruhlarda titul kodlari takrorlanadi.
  const byCodeOnly = (code: number | null): RowMatch => {
    const [owner, ...more] = listed.filter(has(code));
    if (more.length > 0) return unmatched('AMBIGUOUS_NAME');
    return owner
      ? { type: 'matched', by: 'code', student: owner.s }
      : unmatched('STUDENT_NOT_FOUND');
  };

  return ({ code, name }) => {
    const key = nameKey(name);
    if (!key.name) return byCodeOnly(code);
    const exact = pool.open.filter((x) => sameName(x.key, key));
    if (exact.length > 0) return byExactName(pool, exact, code, key);
    return elsewhere(pool.closed, key, code) ?? byNearName(pool, code, key);
  };
}
