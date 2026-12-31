import type { BotBlockedItem, UndeliveredNotificationItem } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { undeliveredReason } from './staff-undelivered.js';

const c = t.undelivered;

/** Xabar bormayotgan odam: botni bloklagan va/yoki xabari yetmagan — bitta qator (T-620). */
export interface Unreached {
  userId: string;
  name: string;
  phone: string | null;
  /** Kim: «…ning ota-onasi», «Oʻquvchi» yoki xabar nega yetmagani. */
  about: string;
  blocked: boolean;
  failed: boolean;
  students: readonly { id: string; name: string }[];
  messages: readonly UndeliveredNotificationItem[];
}

export type UnreachedFilter = 'all' | 'blocked' | 'failed';

function fromBlocked(x: BotBlockedItem): Unreached {
  const who =
    x.kind === 'guardian' ? c.parentOf.replace('{names}', x.studentNames.join(', ')) : c.student;
  return {
    userId: x.userId,
    name: x.name,
    phone: x.phone,
    about: [who, x.groups.join(', ')].filter(Boolean).join(' · '),
    blocked: true,
    failed: false,
    students: x.studentIds.map((id, i) => ({ id, name: x.studentNames[i] ?? x.name })),
    messages: [],
  };
}

const fromMessage = (m: UndeliveredNotificationItem): Unreached => ({
  userId: m.userId,
  name: m.userName,
  phone: m.phone,
  about: `${undeliveredReason(m)} · ${c.types[m.type]}`,
  blocked: false,
  failed: false,
  students: [],
  messages: [],
});

export function unreached(
  blocked: readonly BotBlockedItem[],
  messages: readonly UndeliveredNotificationItem[],
): Unreached[] {
  const people = new Map(blocked.map((x) => [x.userId, fromBlocked(x)]));
  for (const m of messages) {
    const p = people.get(m.userId) ?? fromMessage(m);
    people.set(m.userId, {
      ...p,
      blocked: p.blocked || m.status === 'blocked',
      failed: p.failed || m.status === 'failed',
      messages: [...p.messages, m],
    });
  }
  return [...people.values()];
}

export const matches = (p: Unreached, filter: UnreachedFilter): boolean =>
  filter === 'all' || p[filter];
