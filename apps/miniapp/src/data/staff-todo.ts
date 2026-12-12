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

/** ADR 0012: javob kutayotgan yozishmalar — birinchi (odam kutib turibdi). */
function chatTodo(k: StaffKpi, can: (permission: string) => boolean): TodoItem[] {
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

/**
 * Muhimlik tartibida: belgilanmagan darslar (har biri alohida), cheklar, so'rovlar, kelmaganlar.
 * Ruxsati yo'q ishi ko'rinmaydi (`can`).
 */
export function staffTodos(k: StaffKpi, can: (permission: string) => boolean): TodoItem[] {
  const out: TodoItem[] = [];
  out.push(...chatTodo(k, can));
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
