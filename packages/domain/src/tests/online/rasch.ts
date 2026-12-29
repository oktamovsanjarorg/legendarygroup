import { levelOf, RASCH_MAX_SCORE, RASCH_MIN_SAMPLE, type RaschLevelName } from './rasch-scale.js';

/**
 * T-541 (BR-53): milliy sertifikat (test qismi) bali — Ona tili loyihasidagi hisob bilan bir xil; namunasi
 * `rasch.fixture.json`. Guruh faqat savol qiyinligini aytadi, ball esa o'quvchining o'z javoblaridan chiqadi va
 * guruh o'rtachasiga bog'liq emas:
 *   og'irlik = exp(0.25 · clamp(z(qiyinlik), ±2)),  ball = markaz + qiyalik · logit((Σ to'g'ri·og'irlik + 0.5) / (Σ og'irlik + 1))
 * va teng og'irlikdagi baldan past bo'lmaydi. Sof va deterministik; pul emas — float ruxsat.
 */
export type Mark = 0 | 1;

/** Fanga xos shkala (`rasch-subjects.ts`). */
export interface RaschScale {
  center: number;
  slope: number;
}

export interface RaschResult {
  /** Har topshiruvchining bali (kirish tartibida), 0..75, bir xona. */
  score: number[];
  level: (RaschLevelName | null)[];
  /** Savol qiyinligi hisobga olindimi; yo'q — ball «dastlabki». */
  calibrated: boolean;
}

/** Hammasini to'g'ri yoki xato yechganda cheksiz qiymat o'rniga xom ball shunchaga suriladi. */
const EXTREME_ADJ = 0.3;
const MAX_ROUNDS = 300;
const DIFFICULTY_STRENGTH = 0.25;
const DIFFICULTY_Z_LIMIT = 2;

const sum = (xs: readonly number[]) => xs.reduce((a, x) => a + x, 0);
const at = (xs: readonly number[], i: number) => xs[i] ?? 0;
const probability = (theta: number, b: number) => 1 / (1 + Math.exp(-(theta - b)));
const clampStep = (x: number) => Math.max(-1, Math.min(1, x));

/** Bitta Nyuton qadami: kuzatilgan va kutilgan yig'indi farqi / ma'lumot miqdori. */
function newtonStep(observed: number, chances: readonly number[]): number {
  let expected = 0;
  let info = 0;
  for (const p of chances) {
    expected += p;
    info += p * (1 - p);
  }
  return clampStep((observed - expected) / Math.max(info, 1e-6));
}

/** Topshiruvchi va savollarni navbat bilan moslaydi (JMLE); `b` joyida o'zgaradi, o'rtachasi 0. */
function fit(
  matrix: readonly (readonly Mark[])[],
  b: number[],
  items: readonly number[],
  persons: readonly number[],
): void {
  const len = items.length;
  const total = matrix[0]?.length ?? 0;
  const raw = persons.map((n) => sum(items.map((i) => at(matrix[n] ?? [], i))));
  const target = raw.map((r) => (r === 0 ? EXTREME_ADJ : r === len ? len - EXTREME_ADJ : r));
  const solved = items.map((i) => sum(persons.map((n) => at(matrix[n] ?? [], i))));
  const theta = persons.map((n) => {
    const r = sum(matrix[n] ?? []);
    return Math.log(r / (total - r));
  });
  for (let round = 0; round < MAX_ROUNDS; round++) {
    let change = 0;
    persons.forEach((_, k) => {
      const t = at(theta, k);
      const step = newtonStep(
        at(target, k),
        items.map((i) => probability(t, at(b, i))),
      );
      theta[k] = t + step;
      change = Math.max(change, Math.abs(step));
    });
    items.forEach((i, k) => {
      const d = at(b, i);
      const step = newtonStep(
        at(solved, k),
        theta.map((t) => probability(t, d)),
      );
      // Kutilgandan ko'p yechilgan savol osonroq, kam yechilgani qiyinroq
      b[i] = d - step;
      change = Math.max(change, Math.abs(step));
    });
    const mean = sum(items.map((i) => at(b, i))) / len;
    for (const i of items) b[i] = at(b, i) - mean;
    if (change < 1e-3) break;
  }
}

/** Savol qiyinliklari (logit). Hamma yechgan savol — eng oson, hech kim yechmagan — eng qiyin. */
export function calibrate(matrix: readonly (readonly Mark[])[]): number[] {
  const people = matrix.length;
  const total = matrix[0]?.length ?? 0;
  const solved = Array.from({ length: total }, (_, i) => sum(matrix.map((row) => at(row, i))));
  const b = new Array<number>(total).fill(0);
  const items = [...b.keys()].filter((i) => at(solved, i) > 0 && at(solved, i) < people);
  const persons = [...matrix.keys()].filter((n) => {
    const r = sum(matrix[n] ?? []);
    return r > 0 && r < total;
  });
  for (const i of items) b[i] = Math.log((people - at(solved, i)) / at(solved, i));
  if (items.length >= 2 && persons.length >= 2) {
    fit(matrix, b, items, persons);
    // Wright tuzatishi: kichik namunada qiyinliklar kattalashib ketadi
    for (const i of items) b[i] = (at(b, i) * (items.length - 1)) / items.length;
  }
  const known = items.map((i) => at(b, i));
  const easiest = known.length ? Math.min(...known) - 1 : -1;
  const hardest = known.length ? Math.max(...known) + 1 : 1;
  return b.map((d, i) => {
    if (at(solved, i) === people) return easiest;
    return at(solved, i) === 0 ? hardest : d;
  });
}

/** Qiyinroq savol biroz og'irroq: 0.61..1.65. */
export function difficultyWeights(b: readonly number[]): number[] {
  const mean = b.length ? sum(b) / b.length : 0;
  const sd = b.length > 1 ? Math.sqrt(sum(b.map((x) => (x - mean) ** 2)) / (b.length - 1)) : 0;
  return b.map((x) => {
    const z = sd > 1e-9 ? (x - mean) / sd : 0;
    const limited = Math.max(-DIFFICULTY_Z_LIMIT, Math.min(DIFFICULTY_Z_LIMIT, z));
    return Math.exp(DIFFICULTY_STRENGTH * limited);
  });
}

function abilityScore(row: readonly Mark[], weights: readonly number[], scale: RaschScale): number {
  const got = sum(row.map((x, i) => x * at(weights, i)));
  const p = (got + 0.5) / (sum(weights) + 1);
  const t = scale.center + scale.slope * Math.log(p / (1 - p));
  return Math.round(Math.max(0, Math.min(RASCH_MAX_SCORE, t)) * 10) / 10;
}

/**
 * `matrix[p][i]`: 1 — to'g'ri yoki bekor qilingan (BR-42: hammaga to'liq ball), 0 — noto'g'ri yoki bo'sh. Birinchi
 * topshiruvchidan ball chiqadi; 30 tadan kam bo'lsa hamma savol teng og'irlikda.
 */
export function raschScores(matrix: readonly (readonly Mark[])[], scale: RaschScale): RaschResult {
  const calibrated = matrix.length >= RASCH_MIN_SAMPLE;
  const equal = (matrix[0] ?? []).map(() => 1);
  const weights = calibrated ? difficultyWeights(calibrate(matrix)) : equal;
  const score = matrix.map((row) =>
    Math.max(abilityScore(row, weights, scale), abilityScore(row, equal, scale)),
  );
  return { score, level: score.map(levelOf), calibrated };
}
