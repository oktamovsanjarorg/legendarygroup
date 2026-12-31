import { sql, type SQL } from 'drizzle-orm';
import { grades } from './schema/grades.js';
import { groups } from './schema/groups.js';

const scale = sql`${groups.gradingConfig}->>'scale'`;

/** Baho 100 ballik koʻrinishda: 5 ballik guruhda 4 → 80. Soʻrovda `groups` ulangan boʻlishi shart. */
export const gradeOf100Sql: SQL<number> = sql`(case when ${scale} = '0_5' then ${grades.value} * 20 else ${grades.value} end)`;

/**
 * Oʻrtacha baho: bir xil shkalada — oʻsha shkalada (4,5 yoki 85). Oʻquvchi 5 va 100 ballik guruhda
 * birga oʻqisa, aralash oʻrtacha maʼnosiz (4 va 90 → 47) — hammasi 100 ballikka keltiriladi.
 */
export const averageGradeSql: SQL<number | null> =
  sql`round((case when count(distinct ${scale}) > 1 then avg(${gradeOf100Sql}) else avg(${grades.value}) end)::numeric, 1)::float`;
