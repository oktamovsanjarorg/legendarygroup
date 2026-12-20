/**
 * T-281 (utest `01 §8`): Rasch (bir parametrli) modeli bo'yicha qobiliyat va standart ball. Sof va deterministik:
 * qo'shma maksimal ehtimollik (JMLE), qat'iy 60 qadam. Pul emas — float ruxsat.
 */
export const RASCH_MIN_ATTEMPTS = 15;

/** Daraja chegaralari (standart ball): A+ ≥ 70, A ≥ 65, B+ ≥ 60, B ≥ 55, C+ ≥ 50, C ≥ 46. */
export const RASCH_LEVEL_CUTS = [
  ['A+', 70],
  ['A', 65],
  ['B+', 60],
  ['B', 55],
  ['C+', 50],
  ['C', 46],
] as const;

export type RaschLevelName = (typeof RASCH_LEVEL_CUTS)[number][0];

export function levelOf(score: number): RaschLevelName | null {
  return RASCH_LEVEL_CUTS.find(([, min]) => score >= min)?.[0] ?? null;
}

export interface RaschResult {
  /** Har topshiruvchi uchun (kirish tartibida): qobiliyat, logit. */
  ability: number[];
  /** Standart ball 0..100, o'rtacha 50, σ = 10, bir xona. */
  standardScore: number[];
  level: (RaschLevelName | null)[];
}

const STEPS = 60;
const logistic = (x: number) => 1 / (1 + Math.exp(-x));
const clamp = (x: number, lim: number) => Math.max(-lim, Math.min(lim, x));

/**
 * `responses[p][i]`: 1 — to'g'ri, 0 — noto'g'ri/bo'sh. Bekor qilingan va hamma to'g'ri/hamma xato savollar
 * qobiliyatga ma'lumot bermaydi — chiqarib tashlanadi. Topshiruvchi < 15 yoki ishchi savol < 2 bo'lsa — null.
 */
export function raschScores(responses: readonly (readonly (0 | 1)[])[]): RaschResult | null {
  const n = responses.length;
  if (n < RASCH_MIN_ATTEMPTS) return null;
  const total = responses[0]?.length ?? 0;
  const items = Array.from({ length: total }, (_, i) => i).filter((i) => {
    const c = responses.reduce((a, r) => a + (r[i] ?? 0), 0);
    return c > 0 && c < n;
  });
  const len = items.length;
  if (len < 2) return null;
  const raw = responses.map((r) => items.reduce((a, i) => a + (r[i] ?? 0), 0));
  const itemRaw = items.map((i) => responses.reduce((a, r) => a + (r[i] ?? 0), 0));
  // Chekka ballar uchun 0.5 tuzatish (0 va len ball cheksiz logit beradi)
  const adj = raw.map((s) => Math.min(len - 0.5, Math.max(0.5, s)));
  const theta = adj.map((s) => Math.log(s / (len - s)));
  const diff = itemRaw.map((c) => Math.log((n - c) / c));
  for (let step = 0; step < STEPS; step++) {
    theta.forEach((t, p) => {
      let e = 0;
      let v = 0;
      for (const d of diff) {
        const pr = logistic(t - d);
        e += pr;
        v += pr * (1 - pr);
      }
      theta[p] = t + clamp(((adj[p] as number) - e) / Math.max(v, 1e-6), 1);
    });
    diff.forEach((d, k) => {
      let e = 0;
      let v = 0;
      for (const t of theta) {
        const pr = logistic(t - d);
        e += pr;
        v += pr * (1 - pr);
      }
      diff[k] = d - clamp(((itemRaw[k] as number) - e) / Math.max(v, 1e-6), 1);
    });
    const mean = diff.reduce((a, d) => a + d, 0) / len;
    for (let k = 0; k < len; k++) diff[k] = (diff[k] as number) - mean;
  }
  const mu = theta.reduce((a, t) => a + t, 0) / n;
  const sd = Math.sqrt(theta.reduce((a, t) => a + (t - mu) ** 2, 0) / n);
  const standardScore = theta.map((t) =>
    sd < 1e-9 ? 50 : Math.round(Math.min(100, Math.max(0, 50 + (10 * (t - mu)) / sd)) * 10) / 10,
  );
  return { ability: theta, standardScore, level: standardScore.map(levelOf) };
}
