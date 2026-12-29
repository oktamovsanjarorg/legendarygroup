import type { RaschScale } from './rasch.js';

/**
 * T-541 (BR-53): milliy sertifikatda fanga xos qoidalar. Manba va iqtiboslar — ADR 0013 (2026-12-29 qo'shimchasi).
 * Umumiy qism (75 chegarasi, darajalar, 30 kishi) — `rasch-scale.ts`. `scale` hozir hamma fanda 50 / 14: boshqa
 * qiymatga o'tish uchun haqiqiy natijalar bilan tekshirish kerak.
 */
export interface RaschSubject {
  /** Rasmiy testdagi savollar soni va baholanadigan kataklar (a va b bandi — alohida katak, 0/1). */
  questions: number;
  cells: number;
  /** Yozma qism (esse, yozma ish) test bali ichiga kirmaydi. */
  written: boolean;
  scale: RaschScale;
}

const SCALE: RaschScale = { center: 50, slope: 14 };
const FULL: RaschSubject = { questions: 45, cells: 55, written: false, scale: SCALE };
const LAB: RaschSubject = { questions: 43, cells: 40, written: true, scale: SCALE };

export const RASCH_SUBJECTS = {
  matematika: FULL,
  fizika: FULL,
  geografiya: FULL,
  tarix: FULL,
  ona_tili: { questions: 45, cells: 49, written: true, scale: SCALE },
  kimyo: LAB,
  biologiya: LAB,
} as const satisfies Record<string, RaschSubject>;

export type RaschSubjectId = keyof typeof RASCH_SUBJECTS;

/** `off` — fan aniq, lekin bu shkala unga to'g'ri kelmaydi (chet tili) yoki rasmiy qoidasi topilmagan. */
export type SubjectMatch = RaschSubjectId | 'off' | null;

const NAMES: readonly (readonly [Exclude<SubjectMatch, null>, readonly string[]])[] = [
  ['matematika', ['matematika', 'matem', 'algebra', 'geometriya', 'math', 'математика']],
  ['fizika', ['fizika', 'physics', 'физика']],
  ['geografiya', ['geografiya', 'geography', 'география']],
  ['tarix', ['tarix', 'tarixi', 'history', 'история']],
  [
    'ona_tili',
    ['ona tili', "o'zbek tili", 'adabiyot', 'rus tili', 'qoraqalpoq tili', 'русский язык'],
  ],
  ['kimyo', ['kimyo', 'chemistry', 'химия']],
  ['biologiya', ['biologiya', 'biology', 'биология']],
  // Chet tili — alohida nizom va B1/B2/C1; «Ingiliz tili» — bazada uchraydigan yozilishi
  [
    'off',
    [
      'ingliz tili',
      'ingiliz tili',
      'english',
      'ielts',
      'cefr',
      'nemis tili',
      'fransuz tili',
      'huquqshunoslik',
      'huquq',
      'право',
    ],
  ],
];

const words = (s: string) =>
  ` ${s
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[ʻʼ'‘’`´ʹ′]/gu, "'")
    .replace(/[^\p{L}']+/gu, ' ')
    .trim()} `;

/**
 * Erkin matndan fan: «Kimyo(2-guruh)» → kimyo. Butun so'z bo'yicha; topilmasa yoki bir nechta fan chiqsa — null
 * (hisob o'ylab topilmaydi).
 */
export function matchSubject(text: string | null | undefined): SubjectMatch {
  const w = words(text ?? '');
  const found = NAMES.filter(([, names]) => names.some((n) => w.includes(` ${n} `)));
  return found.length === 1 ? (found[0]?.[0] ?? null) : null;
}

/** Guruh qaysi fanda: yozilgan «Fan», u bo'sh bo'lsa — guruh nomi, keyin kurs nomi. */
export interface SubjectSource {
  subject: string | null;
  name: string;
  course: string;
}

const groupSubject = (g: SubjectSource): SubjectMatch =>
  g.subject ? matchSubject(g.subject) : (matchSubject(g.name) ?? matchSubject(g.course));

/** Test fani: hamma guruhi bitta fanda bo'lsa — shu; bittasi noma'lum yoki fanlar har xil bo'lsa — null. */
export function subjectOfGroups(groups: readonly SubjectSource[]): SubjectMatch {
  const all = new Set(groups.map(groupSubject));
  return all.size === 1 ? ([...all][0] ?? null) : null;
}
