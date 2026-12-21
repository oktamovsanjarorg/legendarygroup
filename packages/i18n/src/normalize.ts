/**
 * Qidiruv normalizatsiyasi (CLAUDE.md "Matnlar": har ikki yozuv bir xil): barcha apostrof
 * shakllari (' ‘ ’ ʻ ʼ ` ´) → `'`, kichik harf, ortiqcha bo'shliq yo'q, kirill emas — lotin.
 * DB'da normalizatsiyalangan ustun ustida `pg_trgm` indeks (T-105).
 */
const APOSTROPHES = /['‘’ʻʼ`´]/g;

export function normalizeUz(text: string): string {
  return text.normalize('NFC').replace(APOSTROPHES, "'").toLowerCase().replace(/\s+/g, ' ').trim();
}

/**
 * Koʻrsatish uchun nom (T-524): ortiqcha boʻshliqlar olinadi, qavs oldidan bitta boʻshliq,
 * qavs ichida chetki boʻshliq yoʻq — «Kimyo(2-guruh)» va «Kimyo (1-guruh )» bir xil koʻrinadi.
 * Maʼlumot oʻzgarmaydi, faqat ekranda.
 */
export function tidyLabel(text: string): string {
  return text
    .replace(/\s+/g, ' ')
    .replace(/\(\s+/g, '(')
    .replace(/\s+\)/g, ')')
    .replace(/([^\s(])\(/g, '$1 (')
    .trim();
}

/** Ism/nom tartibi kaliti: apostrof shakllari va katta-kichik harf tartibni buzmaydi. */
export const sortKeyUz = (text: string): string => normalizeUz(text).replace(/'/g, '');

const COLLATOR = new Intl.Collator('en', { numeric: true });

/** Tabiiy tartib: «Kimyo (2-guruh)» → «Kimyo (10-guruh)» (raqam son sifatida). */
export const compareUz = (a: string, b: string): number =>
  COLLATOR.compare(sortKeyUz(a), sortKeyUz(b)) || COLLATOR.compare(a, b);
