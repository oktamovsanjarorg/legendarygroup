/** `demo:seed` maʼlumoti: hammasi oʻylab topilgan (maketlardagi nomlar bilan). */
export const DEMO_NOTE = 'Namunaviy maʼlumot (demo:seed)';

export const DEMO_ROOMS = ['102-xona', '204-xona'] as const;
export const DEMO_COURSES = [
  { name: 'IELTS', price: 650_000n },
  { name: 'Matematika', price: 450_000n },
] as const;
/** Telefonlar — mavjud boʻlmagan diapazon; Telegram ulanmagan (xabar ketmaydi). */
export const DEMO_TEACHERS = [
  { fullName: 'Rustam Karimov', phone: '+998900000101' },
  { fullName: 'Aziz Rustamov', phone: '+998900000102' },
] as const;

export interface DemoGroup {
  name: string;
  course: number;
  room: number;
  teacher: number;
  /** 1 — dushanba … 7 — yakshanba. */
  weekdays: readonly number[];
  startTime: string;
  endTime: string;
  size: number;
}
/** 3 guruh, jami 40 oʻquvchi (R-02 qabul mezoni). */
export const DEMO_GROUPS: readonly DemoGroup[] = [
  {
    name: 'IELTS 7.0',
    course: 0,
    room: 0,
    teacher: 0,
    weekdays: [1, 3, 5],
    startTime: '15:00',
    endTime: '16:30',
    size: 13,
  },
  {
    name: 'IELTS 6.0',
    course: 0,
    room: 1,
    teacher: 1,
    weekdays: [2, 4, 6],
    startTime: '15:00',
    endTime: '16:30',
    size: 14,
  },
  {
    name: 'Matematika 9',
    course: 1,
    room: 1,
    teacher: 0,
    weekdays: [1, 3, 5],
    startTime: '09:00',
    endTime: '10:30',
    size: 13,
  },
];

const SURNAMES = 'Karimov Rahimov Aliyev Yusupov Tursunov Abdullayev Ergashev Nazarov'.split(' ');
const BOYS = 'Anvar Jasur Sardor Bobur Aziz Otabek Sherzod Ulugʻbek Diyor Islom'.split(' ');
const GIRLS = 'Madina Dilnura Zarina Nigora Sevara Malika Shahzoda Gulnoza Mohira Kamola'.split(
  ' ',
);

/** 40 ta takrorlanmas ism (8 familiya × 10 ism, jins navbat bilan). */
export function demoStudentName(i: number): { fullName: string; gender: 'male' | 'female' } {
  const girl = i % 2 === 1;
  const surname = `${SURNAMES[i % SURNAMES.length]}${girl ? 'a' : ''}`;
  const name = (girl ? GIRLS : BOYS)[(i >> 1) % BOYS.length];
  return { fullName: `${surname} ${name}`, gender: girl ? 'female' : 'male' };
}

/** Deterministik 0…99 (qayta ishga tushirishda bir xil natija; `Math.random` emas). */
export function roll(a: number, b: number): number {
  return (((a + 1) * 7919 + (b + 1) * 104_729) >>> 0) % 100;
}

/** Davomat taqsimoti: ~84% keldi, 7% kechikdi, 6% kelmadi, 3% sababli. */
export function demoAttendance(r: number): 'present' | 'late' | 'absent' | 'excused' {
  if (r < 84) return 'present';
  if (r < 91) return 'late';
  return r < 97 ? 'absent' : 'excused';
}

/** Toʻlov rejasi (oʻquvchi tartib raqami boʻyicha): necha oy toʻlaydi — 2, 1 yoki 0. */
export function demoPaidMonths(i: number): 0 | 1 | 2 {
  const r = i % 10;
  if (r < 7) return 2;
  return r < 9 ? 1 : 0;
}
