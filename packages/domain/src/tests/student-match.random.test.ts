import { describe, expect, it } from 'vitest';
import { nameKey, sameName } from './names.js';
import { createStudentMatcher, type MatchStudent } from './student-match.js';

/** Oʻylab topilgan, lekin markazdagiga oʻxshash ismlar: aka-uka, adash va bir harfga farqli familiyalar koʻp. */
const SURNAMES = [
  'Karimov Rahimov Rahmonov Nazarov Nazirov Toʻrayev Qodirov Sobirov Salimov Halimov',
  'Ergashev Yusupov Abdullayev Mirzayev Sharipov Sharofov Gʻaniyev Xolmatov Saidov Aliyev',
  'Valiyev Ismoilov Ibrohimov Ibragimov Tursunov Normatov Nurmatov Qoʻchqorov Mamatqulov Jumayev',
]
  .join(' ')
  .split(' ');
const BOYS =
  'Hasan Husan Aziz Anvar Akmal Akbar Akrom Ikrom Sardor Sarvar Jasur Doniyor Bobur Umid Alisher Otabek Ulugʻbek Sherzod Shahzod Diyor'.split(
    ' ',
  );
const GIRLS =
  'Madina Zilola Dilola Nilufar Dilnoza Dilnora Shahnoza Shahzoda Aziza Umida Diyora Kamola Komila Laylo Lola Malika Sevinch Munisa Nodira Mohira'.split(
    ' ',
  );

/** Takrorlanadigan «tasodif» — test har safar bir xil. */
let seed = 20261230;
const rnd = (n: number): number => {
  seed = (seed * 48271) % 2147483647;
  return seed % n;
};
const pick = (list: readonly string[]): string => list[rnd(list.length)] ?? '';

const invent = (i: number): MatchStudent => {
  const girl = rnd(2) === 1;
  const surname = pick(SURNAMES) + (girl ? 'a' : '');
  return { id: `s${i}`, fullName: `${surname} ${pick(girl ? GIRLS : BOYS)}`, codes: [i + 1] };
};

const all = Array.from({ length: 300 }, (_, i) => invent(i));

const spell = (name: string): string =>
  name
    .replace(/oʻ/gi, 'u')
    .replace(/gʻ/gi, 'g')
    .replace(/q/gi, 'k')
    .replace(/x/gi, 'h')
    .split(' ')
    .reverse()
    .join(' ')
    .toUpperCase();

/** Bitta harf tushib qoladi, almashadi yoki oʻrni almashadi. */
const typo = (name: string): string => {
  const at = 1 + rnd(name.length - 2);
  const kind = rnd(3);
  if (kind === 0) return name.slice(0, at) + name.slice(at + 1);
  if (kind === 1) return name.slice(0, at) + pick(['a', 'o', 'i', 'n', 'r']) + name.slice(at + 1);
  return name.slice(0, at) + (name[at + 1] ?? '') + (name[at] ?? '') + name.slice(at + 2);
};

// Har qator 300 ism bilan solishtiriladi — sekin CI mashinasida 5 soniyadan oshadi.
describe(
  'BR-35: 300 oʻylab topilgan ismda xato bolaga biriktirish yoʻq',
  { timeout: 60_000 },
  () => {
    const roster = (without?: string) => all.filter((s) => s.id !== without);
    const codeOf = (s: MatchStudent) =>
      [s.codes[0] ?? null, null, 9999, rnd(300) + 1][rnd(4)] ?? null;

    /** Har bolaning qatori har xil buzilgan holda; natija — boshqa bolaga oʻzi yozilganlar. */
    const check = (write: (name: string) => string, absent = false) => {
      let right = 0;
      const wrong: string[] = [];
      for (const s of all) {
        const code = absent ? null : codeOf(s);
        const name = write(s.fullName);
        const m = createStudentMatcher(roster(absent ? s.id : undefined))({ code, name });
        if (m.type !== 'matched') continue;
        const found = all.find((x) => x.id === m.student.id);
        // Adashlar orasida fayldagi kod hal qilgan boʻlsa — bu ham toʻgʻri javob.
        const namesake = m.by === 'code' && found?.fullName === s.fullName;
        if (m.student.id === s.id || namesake) right++;
        else wrong.push(`${s.fullName} → «${name}», ${code} → ${found?.fullName ?? ''}`);
      }
      return { right, wrong };
    };

    it('boshqacha yozilgan (kirillsiz variant, tartib, q/k, oʻ/u)', () => {
      const { right, wrong } = check(spell);
      expect(wrong).toEqual([]);
      expect(right).toBeGreaterThan(200);
    });

    it('bitta harf xato', () => {
      const { wrong } = check(typo);
      expect(wrong).toEqual([]);
    });

    // «Nurmatov» va «Normatov» (o/u) — bir ism: egasi shunday dedi, shuning uchun adash hisoblanadi.
    it('fayldagi bola bazada yoʻq — boshqasiga yozilmaydi', () => {
      const namesakes = new Set(
        all
          .filter((s) =>
            all.some((o) => o !== s && sameName(nameKey(o.fullName), nameKey(s.fullName))),
          )
          .map((s) => s.id),
      );
      const wrong = all.flatMap((s) => {
        if (namesakes.has(s.id)) return [];
        const m = createStudentMatcher(roster(s.id))({ code: null, name: s.fullName });
        return m.type === 'matched' ? [`${s.fullName} → ${m.student.fullName}`] : [];
      });
      expect(wrong).toEqual([]);
    });
  },
);
