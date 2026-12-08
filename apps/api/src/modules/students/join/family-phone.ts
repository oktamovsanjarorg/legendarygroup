import { normalizeUz } from '@lg/i18n';

/** Levenshtein masofasi (qisqa soʻzlar uchun). */
function distance(a: string, b: string): number {
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++)
      cur[j] = Math.min(
        (prev[j] ?? 0) + 1,
        (cur[j - 1] ?? 0) + 1,
        (prev[j - 1] ?? 0) + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    prev = cur;
  }
  return prev[b.length] ?? 0;
}

const words = (s: string) => normalizeUz(s).split(/\s+/).filter(Boolean);
const close = (a: string, b: string) => a === b || (a.length >= 4 && distance(a, b) <= 1);

/**
 * T-231 (Q-133): botda yozilgan ism bazadagi oʻquvchiniki-mi? Soʻzlar tartibsiz, har soʻz
 * juftiga ≤ 1 harf xato (≥ 4 harfli). Mos — farqlar yigʻindisi, aks holda `null`.
 * «Gulnora Allayarova» va «Dilnura Allayarova» — `null` (ota-ona).
 */
export function nameDistance(typed: string, stored: string): number | null {
  const a = words(typed);
  const b = words(stored);
  if (a.length === 0 || b.length === 0) return null;
  const [short, long] = a.length <= b.length ? [a, b] : [b, a];
  const left = [...long];
  let sum = 0;
  for (const w of short) {
    const i = left.findIndex((x) => x === w);
    const j = i >= 0 ? i : left.findIndex((x) => close(w, x));
    if (j < 0) return null;
    sum += distance(w, left[j] ?? '');
    left.splice(j, 1);
  }
  return sum;
}

export const sameName = (typed: string, stored: string): boolean =>
  nameDistance(typed, stored) !== null;

/** Bir raqamdagi oʻquvchilardan ismi eng yaqini; teng yoki yoʻq — `null` (ota-ona deb olinadi). */
export function closestByName<T extends { fullName: string }>(typed: string, list: readonly T[]) {
  const scored = list
    .map((s) => ({ s, d: nameDistance(typed, s.fullName) }))
    .filter((x): x is { s: T; d: number } => x.d !== null)
    .sort((x, y) => x.d - y.d);
  const [best, next] = scored;
  return best && (!next || next.d > best.d) ? best.s : null;
}
