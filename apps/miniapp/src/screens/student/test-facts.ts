import type { MyOnlineTestItem } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { actionOf } from '../../data/attempt-map.js';
import { deadlineOf } from '../../data/student-today-tests.js';
import { untilText } from '../../data/test-when.js';
import { correctText } from './today-tests.js';

const m = t.onlineTest;

export const factsOf = (i: MyOnlineTestItem) =>
  [
    m.questions.replace('{n}', String(i.questionCount)),
    i.timeLimitMin && m.minutes.replace('{n}', String(i.timeLimitMin)),
  ]
    .filter(Boolean)
    .join(' · ');

/** Ochiq testning holati: hali boshlanmagan, boshlangan yoki topshirilgan. */
export function openFacts(i: MyOnlineTestItem, nowMs: number) {
  const action = actionOf(i);
  const deadline = action === 'continue' ? deadlineOf(i) : i.closesAt;
  const until = deadline ? untilText(deadline, nowMs) : undefined;
  if (action === 'result')
    return {
      label: m.youSubmitted,
      when: until && m.stillOpen.replace('{until}', until),
      subtitle: i.attempt?.score ? correctText(i) : factsOf(i),
      action: m.seeResult,
    };
  return {
    label: action === 'continue' ? m.inProgress : m.openTest,
    when: until,
    subtitle: factsOf(i),
    action: action === 'continue' ? m.continue : m.start,
  };
}
