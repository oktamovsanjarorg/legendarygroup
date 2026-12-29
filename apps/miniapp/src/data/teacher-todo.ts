import type { TeacherTestItem } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import type { TodoItem } from './staff-todo.js';
import { untilText } from './test-when.js';

const h = t.teacherHome;

const testHint = (x: TeacherTestItem, nowMs: number) =>
  [h.testOpen, x.closesAt && untilText(x.closesAt, nowMs)].filter(Boolean).join(' · ');

/**
 * Ustozning «Eʼtibor kerak» roʻyxati (T-557): javob kutayotgan suhbatlar, ochiq testlar («3/11»
 * topshirdi), orqada qolayotgan oʻquvchilar. Belgilanmagan dars bu yerda emas — tepadagi roʻyxatda.
 */
export function teacherTodos(d: {
  chat: number;
  tests: readonly TeacherTestItem[];
  behind: number;
  nowMs: number;
}): TodoItem[] {
  const chat: TodoItem = {
    key: 'chat',
    icon: 'chat',
    title: t.chat.title,
    hint: t.todo.chatHint,
    count: d.chat,
    to: '/staff/chat',
  };
  const behind: TodoItem = {
    key: 'behind',
    icon: 'behind',
    title: h.behind,
    hint: h.behindHint,
    count: d.behind,
    to: '/results/attention',
  };
  return [
    ...(d.chat > 0 ? [chat] : []),
    ...d.tests.map((x): TodoItem => ({
      key: `test:${x.id}`,
      icon: 'tests',
      title: x.title,
      hint: testHint(x, d.nowMs),
      // Topshirib, keyin guruhdan chiqqan ham sanaladi — «3/2» boʻlib qolmasin.
      count: `${x.submitted}/${Math.max(x.audience, x.submitted)}`,
      to: '/tests/$testId',
      params: { testId: x.id },
    })),
    ...(d.behind > 0 ? [behind] : []),
  ];
}
