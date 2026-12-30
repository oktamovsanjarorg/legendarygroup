import { type Debts, fanOptions, type RosterStudent } from '../../data/student-roster.js';

/** «Oʻquvchilar» maket maʼlumoti: uzun guruh nomi, koʻp guruh, uzun ism, muzlatilgan, guruhsiz. */
export const CHEM1 = { id: 'k1', name: 'Kimyo (1-guruh)' };
export const CHEM2 = { id: 'k2', name: 'Kimyo (2-guruh)' };
export const NINE = { id: 'm9', name: '9-A matematika' };
export const ENG = { id: 'b1', name: 'Ingliz tili B1' };

export const rosterMock = (over: Partial<RosterStudent> & { id: string }): RosterStudent => ({
  code: 'LG-10001',
  name: 'Aliyev Jasur',
  phones: ['+998912001000'],
  groups: [CHEM1],
  course: 'Kimyo',
  frozen: false,
  archived: false,
  onBot: true,
  parentOnBot: true,
  ...over,
});

export const ROSTER: RosterStudent[] = [
  rosterMock({ id: 'a', code: 'LG-10012', name: 'Abdurahmonov Muhammadamin' }),
  rosterMock({ id: 'b', name: 'Berdiyev Islom', groups: [CHEM2] }),
  rosterMock({ id: 'c', name: 'Boboyeva Rayhona', onBot: false, parentOnBot: false }),
  rosterMock({ id: 'd', name: 'Eshonqulov Temur', groups: [ENG], phones: ['+998935550011'] }),
  rosterMock({
    id: 'e',
    name: 'Gʻaniyeva Shahzoda',
    groups: [CHEM1, NINE, ENG],
    parentOnBot: false,
  }),
  rosterMock({
    id: 'f',
    name: 'Hojimuhammadxonova Shahzodabegim Abdumannobjon qizi',
    groups: [CHEM2],
    onBot: false,
    parentOnBot: false,
  }),
  rosterMock({ id: 'g', name: 'Karimov Bobur', groups: [NINE], frozen: true }),
  rosterMock({ id: 'h', name: 'Oʻrinboyeva Malika', groups: [], course: null }),
];

export const ROSTER_DEBTS: Debts = new Map([
  ['d', { amount: 1_300_000n, days: 46 }],
  ['e', { amount: 1_600_000n, days: 16 }],
  ['f', { amount: 800_000n, days: 0 }],
]);
export const ROSTER_ABSENT = new Map([
  ['a', 2],
  ['e', 4],
]);
export const ROSTER_FANS = fanOptions([
  { id: 'k1', subject: 'Kimyo', course: { id: 'c1', name: '1-guruh' } },
  { id: 'k2', subject: 'kimyo ', course: { id: 'c1', name: '1-guruh' } },
  { id: 'm9', subject: 'Matematika', course: { id: 'c1', name: '1-guruh' } },
  { id: 'b1', subject: null, course: { id: 'c1', name: '1-guruh' } },
]);
