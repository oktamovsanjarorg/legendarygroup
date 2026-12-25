import { miniappMessages as t } from '@lg/i18n';
import type { StaffKpi } from '../screens/staff/dashboard.js';

const d = t.todo;
const chatT = t.chat;

/** «Kutayotgan ishlar» bandi (T-220): gap + izoh + to'g'ridan-to'g'ri havola. */
export interface TodoItem {
  key: string;
  tone: 'danger' | 'warning' | 'muted';
  title: string;
  hint: string;
  to: string;
  params?: Record<string, string>;
}

const n = (s: string, v: number) => s.replace('{n}', String(v));

/** Dashboard'dan tashqari kutayotgan ishlar (T-527) — `useHomeCounts`. */
export interface TodoCounts {
  joins: number;
  links: number;
  leads: number;
  oldUnmarked: number;
  chatWaiting: number;
}

/** ADR 0012: javob kutayotgan yozishmalar — birinchi (odam kutib turibdi). */
function chatTodo(k: Partial<TodoCounts>, can: (permission: string) => boolean): TodoItem[] {
  const waiting = k.chatWaiting ?? 0;
  if (waiting === 0 || !can('chat.handle')) return [];
  return [
    {
      key: 'chat',
      tone: 'warning',
      title: n(chatT.todo, waiting),
      hint: chatT.todoHint,
      to: '/staff/chat',
    },
  ];
}

/** T-527: «Qabul» va eski darslar — pastda son turib, tepada «Hammasi joyida» deyilmasin. */
function countTodos(c: Partial<TodoCounts>, can: (permission: string) => boolean): TodoItem[] {
  const rows = [
    ['oldUnmarked', 'attendance.edit_past', '/staff/attendance'],
    ['joins', 'student.manage', '/staff/join-requests'],
    ['leads', 'lead.manage', '/staff/leads'],
    ['links', 'student.manage', '/staff/link-requests'],
  ] as const;
  return rows.flatMap(([key, permission, to]) => {
    const count = c[key] ?? 0;
    if (count === 0 || !can(permission)) return [];
    return [{ key, tone: 'warning' as const, title: n(d[key], count), hint: d[`${key}Hint`], to }];
  });
}

/**
 * Muhimlik tartibida: belgilanmagan darslar (har biri alohida), cheklar, so'rovlar, eski darslar,
 * qabul, kelmaganlar.
 * Ruxsati yo'q ishi ko'rinmaydi (`can`).
 */
export function staffTodos(
  k: StaffKpi,
  can: (permission: string) => boolean,
  counts: Partial<TodoCounts> = {},
): TodoItem[] {
  const out: TodoItem[] = [];
  out.push(...chatTodo(counts, can));
  if (can('attendance.edit_past'))
    for (const l of k.unmarkedList ?? [])
      out.push({
        key: `unmarked:${l.id}`,
        tone: 'danger',
        title: d.unmarked.replace('{group}', l.group).replace('{time}', l.time),
        hint: d.unmarkedHint.replace('{teacher}', l.teacher).replace('{room}', l.room),
        to: '/staff/lessons/$id/attendance',
        params: { id: l.id },
      });
  if (k.queue > 0 && can('payment.review'))
    out.push({
      key: 'queue',
      tone: 'warning',
      title: n(d.queue, k.queue),
      hint: d.queueHint,
      to: '/staff/queue',
    });
  if ((k.approvals ?? 0) > 0)
    out.push({
      key: 'approvals',
      tone: 'warning',
      title: n(d.approvals, k.approvals ?? 0),
      hint: d.approvalsHint,
      to: '/staff/approvals',
    });
  out.push(...countTodos(counts, can));
  if (k.absentToday > 0)
    out.push({
      key: 'absent',
      tone: 'muted',
      title: n(d.absent, k.absentToday),
      hint: d.absentHint,
      to: '/staff/attendance',
    });
  return out;
}
