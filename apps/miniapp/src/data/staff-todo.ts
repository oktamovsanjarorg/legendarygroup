import { miniappMessages as t } from '@lg/i18n';
import type { ApprovalRequest } from '../screens/staff/approvals.js';
import type { StaffKpi } from '../screens/staff/dashboard.js';
import { dayLabel } from '../screens/staff/calendar-week.js';
import type { StaffMenuKey } from './staff-menu.js';

const d = t.todo;
const names = t.staffMore.items;

/** Menyuda bandi yoʻq ishlar. */
export type OwnIcon = 'unmarked' | 'oldUnmarked' | 'absent' | 'behind';

/** «Eʼtibor kerak» qatori (T-220, T-551): nomi, qisqa izohi, soni va toʻgʻri havola. */
export interface TodoItem {
  key: string;
  /** Rangli belgisi — menyudagi oʻsha band bilan bir xil. */
  icon: StaffMenuKey | OwnIcon;
  title: string;
  hint: string;
  /** Oʻngdagi son; bitta aniq dars qatorida yoʻq. */
  count?: number | string;
  to: string;
  params?: Record<string, string>;
  /** Javob kutayotgan soʻrov: qatorda «Koʻrish» tugmasi turadi. */
  request?: true;
}

export interface OldLesson {
  lessonId: string;
  groupName: string;
  date: string;
}

/** Dashboard'dan tashqari kutayotgan ishlar (T-527) — `useHomeCounts`. */
export interface TodoCounts {
  joins: number;
  /** Ulanmoqchi boʻlganlar ismi, eng eskisi birinchi. */
  links: readonly string[];
  /** Yagona kutayotgan tasdiqlash soʻrovi (koʻp boʻlsa — yoʻq, faqat soni). */
  approval?: Pick<ApprovalRequest, 'id' | 'type' | 'requestedBy'> | undefined;
  leads: number;
  oldUnmarked: readonly OldLesson[];
  chatWaiting: number;
}

type Can = (permission: string) => boolean;

/** Oldingi kunlarda qolgan davomat: bitta boʻlsa — toʻgʻri oʻsha darsga, koʻp boʻlsa — roʻyxatga. */
function oldTodo(items: readonly OldLesson[]): TodoItem[] {
  const [last] = [...items].sort((a, b) => b.date.localeCompare(a.date));
  if (!last) return [];
  const rest = items.length - 1;
  const hint = (rest > 0 ? d.oldUnmarkedMore : d.oldUnmarkedHint)
    .replace('{group}', last.groupName)
    .replace('{day}', dayLabel(last.date))
    .replace('{n}', String(rest));
  const row = { key: 'oldUnmarked', icon: 'oldUnmarked', title: d.oldUnmarked, hint } as const;
  return rest > 0
    ? [{ ...row, count: items.length, to: '/staff/attendance' }]
    : [
        {
          ...row,
          count: 1,
          to: '/staff/lessons/$id/attendance',
          params: { id: last.lessonId },
        },
      ];
}

/** Bugungi belgilanmagan darslar — darslar roʻyxati koʻrinmaganda (ruxsat yoʻq yoki yuklanmadi). */
const lessonTodos = (k: StaffKpi): TodoItem[] =>
  (k.unmarkedList ?? []).map((l) => ({
    key: `unmarked:${l.id}`,
    icon: 'unmarked',
    title: d.unmarked.replace('{group}', l.group).replace('{time}', l.time),
    hint: d.unmarkedHint.replace('{teacher}', l.teacher).replace('{room}', l.room),
    to: '/staff/lessons/$id/attendance',
    params: { id: l.id },
  }));

/** Bogʻlanish soʻrovlari: menyuda yoʻq, faqat shu yerda (T-572). */
function linkTodo(names: readonly string[]): TodoItem[] {
  const [name] = names;
  if (name === undefined) return [];
  const hint = names.length > 1 ? d.linksMore : '{name}';
  return [
    {
      key: 'links',
      icon: 'linkRequests',
      title: d.links,
      hint: hint.replace('{name}', name).replace('{n}', String(names.length - 1)),
      count: names.length,
      to: '/staff/link-requests',
      request: true,
    },
  ];
}

/** Tasdiqlash soʻrovlari: bitta boʻlsa — toʻgʻri oʻsha soʻrovga. */
function approvalTodo(count: number, one: TodoCounts['approval']): TodoItem[] {
  if (count === 0) return [];
  const row = { key: 'approvals', icon: 'approvals', count, request: true } as const;
  return one
    ? [
        {
          ...row,
          title: d.approvalTitles[one.type],
          hint: d.asks.replace('{name}', one.requestedBy),
          to: '/staff/approvals/$id',
          params: { id: one.id },
        },
      ]
    : [{ ...row, title: names.approvals, hint: d.approvalsHint, to: '/staff/approvals' }];
}

/** Ota-ona yuborgan cheklar. */
const queueTodo = (count: number): TodoItem[] =>
  count === 0
    ? []
    : [
        {
          key: 'queue',
          icon: 'queue',
          title: names.queue,
          hint: d.queueHint,
          count,
          to: '/staff/queue',
          request: true,
        },
      ];

/** Javob kutayotgan soʻrovlar — kimga ruxsati boʻlsa, oʻshanga. */
const requestTodos = (k: StaffKpi, can: Can, counts: Partial<TodoCounts>): TodoItem[] => [
  ...(can('student.manage') ? linkTodo(counts.links ?? []) : []),
  ...(can('approval.decide') ? approvalTodo(k.approvals ?? 0, counts.approval) : []),
  ...(can('payment.review') ? queueTodo(k.queue) : []),
];

/**
 * Muhimlik tartibida: xabarlar (odam kutib turibdi), bugungi darslar, soʻrovlar, cheklar, eski
 * darslar, kelmaganlar. «Qabul» ishlari bu yerda takrorlanmaydi (T-551). Ruxsati yoʻq ish
 * koʻrinmaydi (`can`). `lessonsShown` — bugungi darslar tepadagi roʻyxatda «Belgilash» bilan turibdi.
 */
export function staffTodos(
  k: StaffKpi,
  can: Can,
  counts: Partial<TodoCounts> = {},
  lessonsShown = false,
): TodoItem[] {
  const marks = can('attendance.edit_past');
  const row = (
    key: string,
    icon: TodoItem['icon'],
    [title, hint, count]: readonly [string, string, number],
    to: string,
  ): TodoItem[] => (count > 0 ? [{ key, icon, title, hint, count, to }] : []);
  const chat = can('chat.handle') ? (counts.chatWaiting ?? 0) : 0;
  return [
    ...row('chat', 'chat', [names.chat, d.chatHint, chat], '/staff/chat'),
    ...(marks && !lessonsShown ? lessonTodos(k) : []),
    ...requestTodos(k, can, counts),
    ...(marks ? oldTodo(counts.oldUnmarked ?? []) : []),
    ...row('absent', 'absent', [d.absent, d.absentHint, k.absentToday], '/staff/attendance'),
  ];
}

/** «Hammasi joyida»: eʼtibor roʻyxati, «Qabul» va bugungi darslarda kutayotgan ish yoʻq. */
export const nothingWaits = (
  k: StaffKpi,
  todos: readonly TodoItem[],
  c: Pick<TodoCounts, 'joins' | 'leads'>,
): boolean => todos.length === 0 && (k.unmarkedList ?? []).length === 0 && c.joins + c.leads === 0;
