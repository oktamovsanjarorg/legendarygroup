import type { TeacherTestItem, TestAudienceOptions } from '@lg/contracts';
import { NAMES } from './mock.js';

/** T-535 «Testlar» maketi maʼlumotlari (tasdiqlangan rasmdagi kabi). */
export const TESTS_NOW = Date.parse('2026-12-26T16:40:00+05:00');

const A = { id: 'g1', name: '9-A' };
const B = { id: 'g2', name: '9-B' };
const C = { id: 'g3', name: '10-B' };

const item = (over: Partial<TeacherTestItem> & Pick<TeacherTestItem, 'id' | 'title'>) => ({
  date: '2026-12-26',
  mode: 'online' as const,
  state: 'closed' as const,
  opensAt: null,
  closesAt: null,
  questionCount: 20,
  groups: [A, B],
  students: 0,
  audience: 31,
  submitted: 31,
  averagePercent: null,
  ...over,
});

export const TEST_ITEMS: TeacherTestItem[] = [
  item({
    id: 't1',
    title: '5-mavzu: kasrlar',
    state: 'open',
    closesAt: '2026-12-26T15:00:00Z',
    submitted: 19,
  }),
  item({
    id: 't2',
    title: '6-mavzu: foizlar',
    state: 'draft',
    questionCount: 25,
    groups: [],
    audience: 0,
    submitted: 0,
  }),
  item({
    id: 't5',
    title: 'Yanvar kirish testi',
    mode: 'offline',
    state: 'draft',
    questionCount: null,
    groups: [A],
    audience: 16,
    submitted: 0,
  }),
  item({
    id: 't3',
    title: '4-mavzu: boʻlinish',
    date: '2026-12-18',
    groups: [A, B, C],
    averagePercent: 74,
  }),
  item({ id: 't4', title: 'DTM sinov', date: '2026-12-12', groups: [C], averagePercent: 68 }),
];

const students = (from: number, count: number, groupIds: string[]) =>
  Array.from({ length: count }, (_, i) => ({
    id: `s${from + i}`,
    fullName: NAMES[(from + i) % NAMES.length] ?? 'Oʻquvchi',
    groupIds,
  }));

export const WHOM_OPTIONS: TestAudienceOptions = {
  groups: [
    { id: 'g1', name: '9-A matematika', role: 'main' },
    { id: 'g2', name: '9-B matematika', role: 'main' },
    { id: 'g3', name: '10-B matematika', role: 'assistant' },
  ],
  students: [...students(0, 16, ['g1']), ...students(16, 15, ['g2']), ...students(31, 15, ['g3'])],
};
