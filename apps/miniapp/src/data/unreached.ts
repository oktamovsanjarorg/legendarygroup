import type {
  BotBlockedItem,
  NotificationPerson,
  UndeliveredNotificationItem,
} from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { undeliveredReason } from './staff-undelivered.js';

const c = t.undelivered;

/** Xabar bormayotgan odam: botni bloklagan va/yoki xabari yetmagan — bitta qator (T-620). */
export interface Unreached {
  userId: string;
  name: string;
  phone: string | null;
  /** Kim («…ning ota-onasi» / «Oʻquvchi») va guruhi; xodimda — xabar nega yetmagani. */
  about: string;
  /** Hozir bloklagan (`bot_blocked_at`) — eski xabarning holati emas. */
  blocked: boolean;
  failed: boolean;
  students: readonly { id: string; name: string }[];
  messages: readonly UndeliveredNotificationItem[];
}

export type UnreachedFilter = 'all' | 'blocked' | 'failed';

function aboutOf(p: NotificationPerson): string {
  const names = p.studentNames.join(', ');
  const parent = names ? c.parentOf.replace('{names}', names) : '';
  return [p.kind === 'guardian' ? parent : c.student, p.groups.join(', ')]
    .filter(Boolean)
    .join(' · ');
}

const studentsOf = (p: NotificationPerson, own: string) =>
  p.studentIds.map((id, i) => ({ id, name: p.studentNames[i] ?? own }));

const fromBlocked = (x: BotBlockedItem): Unreached => ({
  userId: x.userId,
  name: x.name,
  phone: x.phone,
  about: aboutOf(x),
  blocked: true,
  failed: false,
  students: studentsOf(x, x.name),
  messages: [],
});

const fromMessage = (m: UndeliveredNotificationItem): Unreached => ({
  userId: m.userId,
  name: m.userName,
  phone: m.phone,
  about: (m.person && aboutOf(m.person)) || `${undeliveredReason(m)} · ${c.types[m.type]}`,
  blocked: false,
  failed: false,
  students: m.person ? studentsOf(m.person, m.userName) : [],
  messages: [],
});

/** Ham ota-ona, ham oʻquvchi boʻlgan bir odam — bitta (server ota-ona yozuvini oldin beradi). */
function blockedPeople(items: readonly BotBlockedItem[]): Map<string, Unreached> {
  const people = new Map<string, Unreached>();
  for (const x of items) if (!people.has(x.userId)) people.set(x.userId, fromBlocked(x));
  return people;
}

/** «Bugun» kartasi va sahifadagi «Bloklagan» — bitta hisob. */
export const blockedCount = (items: readonly BotBlockedItem[]): number => blockedPeople(items).size;

export function unreached(
  blocked: readonly BotBlockedItem[],
  messages: readonly UndeliveredNotificationItem[],
): Unreached[] {
  const people = blockedPeople(blocked);
  for (const m of messages) {
    const p = people.get(m.userId) ?? fromMessage(m);
    people.set(m.userId, {
      ...p,
      failed: p.failed || m.status === 'failed' || !p.blocked,
      messages: [...p.messages, m],
    });
  }
  return [...people.values()];
}

export const matches = (p: Unreached, filter: UnreachedFilter): boolean =>
  filter === 'all' || p[filter];
