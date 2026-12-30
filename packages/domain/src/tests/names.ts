/**
 * Ism va sarlavhalarni solishtirish (BR-35): kirill va lotin, `oʻ`/`o'`, `x`/`h`, `q`/`k` farqi va soʻzlar tartibi
 * hisobga olinmaydi. Faqat solishtirish uchun — foydalanuvchiga koʻrsatilmaydi.
 */
const CYRILLIC: Record<string, string> = {
  а: 'a',
  б: 'b',
  в: 'v',
  г: 'g',
  д: 'd',
  е: 'e',
  ё: 'yo',
  ж: 'j',
  з: 'z',
  и: 'i',
  й: 'y',
  к: 'k',
  л: 'l',
  м: 'm',
  н: 'n',
  о: 'o',
  п: 'p',
  р: 'r',
  с: 's',
  т: 't',
  у: 'u',
  ф: 'f',
  х: 'x',
  ц: 'ts',
  ч: 'ch',
  ш: 'sh',
  щ: 'sh',
  ъ: '',
  ы: 'i',
  ь: '',
  э: 'e',
  ю: 'yu',
  я: 'ya',
  ў: 'o',
  қ: 'q',
  ғ: 'g',
  ҳ: 'h',
};

/** Kichik lotin harflari va raqamlar, soʻzlar orasida bitta boʻshliq; apostroflar tushib qoladi. */
export const latinText = (raw: string): string =>
  raw
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\u0400-\u04FF]/g, (c) => CYRILLIC[c] ?? '')
    .replace(/[`'ʼʻ‘’´ʹ]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/** Bir ismning turli yozilishi bir xil chiqadi: «Қодиров Ҳасан», «Кодиров Хасан», «Qodirov Hasan». */
const loose = (raw: string): string =>
  latinText(raw)
    .replace(/kh|x/g, 'h')
    .replace(/q/g, 'k')
    .replace(/w/g, 'v')
    .replace(/ye/g, 'e')
    .replace(/([a-z])\1+/g, '$1');

const OF_FATHER = /(ovich|evich|ovna|evna)$/;
const CHILD_OF = /^(ogli|ugli|kizi|kiz)$/;

/**
 * Bir xil hisoblanadigan yozilishlar: `oʻ/o/u`, `y/i`, familiyada `-ov/-ev` (`-ova/-eva`), qoʻsh harf. Faqat
 * solishtirishda — eslab qolinadigan yozuv (`sorted`) oʻzgarmaydi.
 */
const canon = (word: string): string =>
  word
    .replace(/u/g, 'o')
    .replace(/y/g, 'i')
    .replace(/ev(a?)$/, 'ov$1')
    .replace(/([a-z])\1+/g, '$1');

export interface NameKey {
  /** Familiya va ism, tartibsiz (`canon`); otasining ismi — `father` da. */
  name: string;
  /** Otasining ismi (yozilgan boʻlsa). */
  father: string;
  /** Eslab qolish kaliti (BR-35, T-588): hamma soʻz tartiblangan holda; bazada saqlanadi. */
  sorted: string;
}

const isFather = (words: readonly string[], i: number): boolean =>
  OF_FATHER.test(words[i] ?? '') || CHILD_OF.test(words[i + 1] ?? '');

export function nameKey(raw: string): NameKey {
  const words = loose(raw).split(' ').filter(Boolean);
  const father: string[] = [];
  const rest: string[] = [];
  words.forEach((word, i) => {
    if (CHILD_OF.test(word)) return;
    (isFather(words, i) ? father : rest).push(canon(word));
  });
  // «Karimovich» yolgʻiz yozilgan boʻlsa — u familiya oʻrnida, tashlab yuborilmaydi.
  const name = rest.length > 0 ? rest : father;
  return {
    name: name.sort().join(' '),
    father: rest.length > 0 ? father.join(' ') : '',
    sorted: [...words].sort().join(' '),
  };
}

/** Yozilgani: kirill/lotin, apostrof, katta-kichik va soʻzlar tartibisiz; otasining ismisiz. */
const written = (raw: string): string => {
  const words = latinText(raw).split(' ').filter(Boolean);
  return words
    .filter((w, i) => !CHILD_OF.test(w) && !isFather(words, i))
    .sort()
    .join(' ');
};

/** Faylda boshqacha yozilgan (q/k, bitta harf…): oʻzi topilgan boʻlsa ham koʻrsatiladi. */
export const writtenDiffers = (file: string, stored: string): boolean =>
  written(file) !== written(stored);

/** Bir odamning ismi: familiya va ism bir xil, otasining ismi ikkalasida yozilgan boʻlsa — u ham. */
export const sameName = (a: NameKey, b: NameKey): boolean =>
  a.name !== '' && a.name === b.name && (!a.father || !b.father || a.father === b.father);

function bigrams(text: string): Map<string, number> {
  const map = new Map<string, number>();
  for (let i = 0; i < text.length - 1; i++) {
    const pair = text.slice(i, i + 2);
    map.set(pair, (map.get(pair) ?? 0) + 1);
  }
  return map;
}

/** 0…1: umumiy harf juftliklari ulushi. */
export function nameSimilarity(a: string, b: string): number {
  if (a === b) return 1;
  if (a.length < 2 || b.length < 2) return 0;
  const [x, y] = [bigrams(a), bigrams(b)];
  let common = 0;
  for (const [pair, n] of x) common += Math.min(n, y.get(pair) ?? 0);
  return (2 * common) / (a.length + b.length - 2);
}
