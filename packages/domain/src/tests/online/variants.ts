/** Imtihon variantlari: `one` — bitta kalit; `same` — savollar tartibi bir xil; `unknown` — aniqlab boʻlmadi. */
export type VariantOrder = 'one' | 'same' | 'unknown';

/** Tasodifan shunday chiqishi ehtimoli bundan katta boʻlsa — xulosa qilinmaydi. */
const BY_CHANCE = 0.01;
/** Skanerda bir-ikki savol istisno boʻlishi mumkin (haqiqiy faylda 30 tadan 1 tasi shunday edi). */
const MOST = 0.8;

/** `n` savoldan kamida `k` tasida tasodifan har xil chiqish ehtimoli (har birida — `p`). */
function atLeast(k: number, n: number, p: number): number {
  let term = (1 - p) ** n;
  let below = 0;
  for (let i = 0; i < k; i++) {
    below += term;
    term *= ((n - i) / (i + 1)) * (p / (1 - p));
  }
  return 1 - below;
}

/**
 * Titul skanerida har variantning oʻz kaliti bor. Javoblar joyi almashtirilgan boʻlsa (savollar tartibi bir xil), bitta
 * savolning kaliti variantlarda har xil chiqadi; savollar ham aralashtirilgan boʻlsa — tasodifiy. Deyarli hamma savolda
 * har xil boʻlsa va bu tasodif boʻlishi ishonarsiz boʻlsa — `same`: Rasch va savollar tahlili savol raqami boʻyicha toʻgʻri.
 */
export function variantOrder(keys: readonly (readonly string[])[], variants = 4): VariantOrder {
  const distinct = [...new Map(keys.map((k) => [k.join(''), k])).values()];
  const [first] = distinct;
  if (!first || distinct.length === 1) return 'one';
  const letters = Math.max(variants, new Set(distinct.flat()).size);
  const differ = first.filter(
    (_, q) => new Set(distinct.map((k) => k[q])).size === distinct.length,
  ).length;
  const chance = distinct.reduce((p, _, i) => p * Math.max(0, (letters - i) / letters), 1);
  const enough = differ >= first.length * MOST && chance < 1;
  return enough && atLeast(differ, first.length, chance) < BY_CHANCE ? 'same' : 'unknown';
}
