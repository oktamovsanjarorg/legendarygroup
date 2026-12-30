import type { ChatDelivery, ChatItem, NotificationStatus } from '@lg/contracts';
import type { ChatMessageRow } from '@lg/db';
import { chatMessages as t } from '@lg/i18n';
import type { NotificationHistoryItem } from '../notifications/index.js';
import type { MessageWithAuthor } from './chat.repository.js';

/** Shuncha kun ichida bot xabari yetmagan boʻlsa — «Yetib bormagan». */
export const PROBLEM_DAYS = 7;

export const preview = (m: ChatMessageRow): string =>
  (m.text?.trim() || (m.mediaKind ? t.media[m.mediaKind] : '')).slice(0, 140);

const DELIVERY: Record<NotificationStatus, ChatDelivery> = {
  queued: 'pending',
  sent: 'sent',
  failed: 'failed',
  blocked: 'blocked',
};
export const deliveryOf = (s: NotificationStatus | undefined): ChatDelivery | null =>
  s ? DELIVERY[s] : null;

export function messageItem(
  m: MessageWithAuthor,
  staffView: boolean,
  delivery: ChatDelivery | null = null,
): ChatItem {
  return {
    id: m.id,
    kind: 'message',
    direction: m.direction,
    text: m.text,
    mediaKind: m.mediaKind,
    // Ota-ona/oʻquvchiga xodim ismi emas — «Markaz» (ADR 0012).
    authorName: m.direction === 'out' && staffView ? m.authorName : null,
    channel: m.channel,
    fileName: m.fileName,
    delivery,
    announcement: false,
    createdAt: m.createdAt.toISOString(),
  };
}

export const staffBotItem = (n: NotificationHistoryItem): ChatItem => ({
  id: `n:${n.id}`,
  kind: n.status === 'failed' || n.status === 'blocked' ? 'undelivered' : 'bot',
  direction: 'out',
  text: [n.title, n.body].filter(Boolean).join('\n'),
  mediaKind: null,
  authorName: null,
  channel: 'bot',
  fileName: null,
  delivery: deliveryOf(n.status),
  announcement: n.type === 'announcement',
  createdAt: n.createdAt.toISOString(),
});

/** Eski oylik hisobotlarda oʻrin qatori bor edi — ota-onaga oʻrin koʻrsatilmaydi. */
const withoutRank = (text: string): string =>
  text
    .split('\n')
    .filter((line) => !line.includes('🏆'))
    .join('\n');

/** Egasining oʻz yozishmasida: yetmagani ham oddiy bot xabari (u baribir ilovada oʻqiydi). */
export const ownBotItem = (n: NotificationHistoryItem, guardian: boolean): ChatItem => {
  const item = staffBotItem(n);
  return {
    ...item,
    kind: 'bot',
    delivery: null,
    text: guardian && item.text ? withoutRank(item.text) : item.text,
  };
};

export const byTime = (a: ChatItem, b: ChatItem): number => a.createdAt.localeCompare(b.createdAt);
