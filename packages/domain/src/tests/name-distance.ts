/**
 * Ismlar orasidagi harf xatosi (BR-35): qaysi farq — xato yozuv, qaysisi — boshqa bola (aka-uka, opa-singil).
 */
import type { NameKey } from './names.js';

/** Harf qoʻshish, tushirish, almashtirish va qoʻshni harflar oʻrin almashishi — bittadan qadam. */
function distance(a: string, b: string): number {
  const rows = [Array.from({ length: b.length + 1 }, (_, j) => j)];
  const at = (i: number, j: number) => rows[i]?.[j] ?? 0;
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    rows.push(row);
    for (let j = 1; j <= b.length; j++) {
      const change = at(i - 1, j - 1) + (a[i - 1] === b[j - 1] ? 0 : 1);
      row[j] = Math.min(at(i - 1, j) + 1, (row[j - 1] ?? 0) + 1, change);
      if (swapped(a, b, i, j)) row[j] = Math.min(row[j] ?? 0, at(i - 2, j - 2) + 1);
    }
  }
  return at(a.length, b.length);
}

const swapped = (a: string, b: string, i: number, j: number): boolean =>
  i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1];

type Pair = readonly [string, string];

/** Ikki ismda bir xil boʻlmagan soʻz juftliklari; soʻzlar soni har xil boʻlsa — `null`. */
function differing(a: NameKey, b: NameKey): Pair[] | null {
  const left = a.name.split(' ');
  const right = b.name.split(' ');
  if (left.length !== right.length) return null;
  const rest = [...right];
  const only = left.filter((word) => {
    const i = rest.indexOf(word);
    if (i >= 0) rest.splice(i, 1);
    return i < 0;
  });
  const pairs = only.map((word): Pair => {
    const best = rest.reduce((x, y) => (distance(word, y) < distance(word, x) ? y : x));
    rest.splice(rest.indexOf(best), 1);
    return [word, best];
  });
  return pairs;
}

/** «Aziz» — «Aziza», «Karimov» — «Karimova»: boshqa bola. */
const otherGender = ([a, b]: Pair): boolean => a === `${b}a` || b === `${a}a`;

const fathersAgree = (a: NameKey, b: NameKey): boolean =>
  !a.father || !b.father || a.father === b.father;

/** Kodi mos kelganda «oʻxshash»: har soʻzda koʻpi bilan uchdan bir qismi, jami ikki harf farq. */
export function alikeNames(a: NameKey, b: NameKey): boolean {
  const pairs = differing(a, b);
  if (!pairs || !fathersAgree(a, b) || pairs.some(otherGender)) return false;
  const steps = pairs.map(([x, y]) => ({
    d: distance(x, y),
    length: Math.max(x.length, y.length),
  }));
  const total = steps.reduce((sum, s) => sum + s.d, 0);
  return total <= 2 && steps.every((s) => s.d * 3 <= s.length);
}

const SURNAME = /(ov|ova)$/;

/** Shundan uzun familiyada bir harf almashishi — xato; qisqada boshqa familiya («Hakimov», «Halimov»). */
const LONG = 8;
const VOWELS = /^[aeio]{2}$/;

/** Familiyada: harf tushib qolgan yoki ortiqcha, oʻrni almashgan, `a`/`o`; uzun familiyada — bitta undosh ham. */
function surnameSlip(x: string, y: string): boolean {
  if (Math.min(x.length, y.length) < 6) return false;
  if (x.length !== y.length) return true;
  const diff = [...x].flatMap((c, i) => (c === y[i] ? [] : [`${c}${y[i] ?? ''}`]));
  const [one = '', swap] = diff;
  if (swap || one === 'ao' || one === 'oa') return true;
  // «Nazarov» va «Nazirov» — ikki familiya: unli almashishi uzun familiyada ham xato hisoblanmaydi.
  return x.length >= LONG && !VOWELS.test(one);
}

/** Ismda juda ehtiyot: faqat oʻrin almashish yoki `h` — bir harf farqli ismlar koʻpincha aka-uka. */
function givenSlip(x: string, y: string): boolean {
  if (Math.min(x.length, y.length) < 5) return false;
  if (x.length === y.length) return [...x].sort().join('') === [...y].sort().join('');
  const [long, short] = x.length > y.length ? [x, y] : [y, x];
  return long.replace(/h/g, '') === short.replace(/h/g, '');
}

/** Bitta soʻz aynan, ikkinchisida bitta harf xato (bosh harf toʻgʻri). */
export function oneTypo(a: NameKey, b: NameKey): boolean {
  const pairs = differing(a, b);
  const [pair, ...more] = pairs ?? [];
  if (!pair || more.length > 0 || !a.name.includes(' ') || !fathersAgree(a, b)) return false;
  const [x, y] = pair;
  if (x[0] !== y[0] || otherGender(pair) || distance(x, y) !== 1) return false;
  return SURNAME.test(x) || SURNAME.test(y) ? surnameSlip(x, y) : givenSlip(x, y);
}
