/**
 * Boʻlaklarning butun foizlari — yigʻindisi doim 100 (eng katta qoldiq usuli): «50 + 26 + 24».
 * Manfiy boʻlak (qaytarish tushumdan koʻp) — 0 %.
 */
export function sharePercents(amounts: readonly bigint[]): number[] {
  const parts = amounts.map((a) => (a > 0n ? a : 0n));
  const total = parts.reduce((s, a) => s + a, 0n);
  if (total === 0n) return parts.map(() => 0);
  const floors = parts.map((a) => Number((a * 100n) / total));
  const rests = parts.map((a) => (a * 100n) % total);
  const left = 100 - floors.reduce((s, n) => s + n, 0);
  const lucky = rests
    .map((rest, i) => ({ rest, i }))
    .sort((a, b) => (a.rest < b.rest ? 1 : a.rest > b.rest ? -1 : a.i - b.i))
    .slice(0, left)
    .map((x) => x.i);
  return floors.map((n, i) => (lucky.includes(i) ? n + 1 : n));
}
