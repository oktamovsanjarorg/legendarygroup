import { sql } from 'drizzle-orm';
import { testResults, tests } from './schema/tests.js';

/**
 * BR-41: aniq (kasrli) test bali — `@lg/domain` `exactScore` egizagi. Natija yoʻq (left join) — `null`.
 */
export const testScoreSql = sql<number>`(case
  when ${testResults.scoreMilli} / 1000 = ${testResults.score} then ${testResults.scoreMilli} / 1000.0
  else ${testResults.score} end)::float8`.mapWith(Number);

/** BR-41: aniq eng koʻp ball — `@lg/domain` `exactMaxScore` egizagi. */
export const testMaxScoreSql = sql<number>`(case when ${tests.mode} = 'online' then coalesce(
  (select nullif(sum(((b ->> 'to')::int - (b ->> 'from')::int + 1) * (b ->> 'pointsMilli')::bigint), 0)
     from jsonb_array_elements(${tests.onlineSections}) b) / 1000.0, ${tests.maxScore})
  else ${tests.maxScore} end)::float8`.mapWith(Number);
