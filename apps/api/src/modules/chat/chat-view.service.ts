import { Inject, Injectable } from '@nestjs/common';
import { type NotificationType, STAFF_NOTIFICATION_TYPES } from '@lg/contracts';
import type {
  ChatListQuery,
  ChatPerson,
  ChatThread,
  ChatThreadList,
  ChatThreadRow,
  MyChat,
} from '@lg/contracts';
import type { Clock } from '@lg/domain';
import { normalizeUz } from '@lg/i18n';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { NotificationHistoryService } from '../notifications/index.js';
import { PeopleDirectoryService, type PersonCard } from '../students/index.js';
import { replyDedupeKey } from './chat-content.js';
import {
  byTime,
  deliveryOf,
  messageItem,
  ownBotItem,
  preview,
  PROBLEM_DAYS,
  staffBotItem,
} from './chat-items.js';
import { ChatRepository } from './chat.repository.js';
import { type ChatActor, ChatService } from './chat.service.js';

const THREAD_MESSAGES = 200;
const THREAD_BOT_ITEMS = 100;
const DAY_MS = 86_400_000;
const STAFF_TYPES: ReadonlySet<NotificationType> = new Set(STAFF_NOTIFICATION_TYPES);

const person = (c: PersonCard): ChatPerson => ({
  userId: c.userId,
  name: c.name,
  role: c.role,
  about: c.about,
});

/** Xabarlar ekranlari (MS-37/38, MG-12, M-STU-05) — faqat oʻqish. */
@Injectable()
export class ChatViewService {
  constructor(
    @Inject(ChatRepository) private readonly repo: ChatRepository,
    @Inject(ChatService) private readonly chat: ChatService,
    @Inject(PeopleDirectoryService) private readonly people: PeopleDirectoryService,
    @Inject(NotificationHistoryService) private readonly history: NotificationHistoryService,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
  ) {}

  async list(actor: ChatActor, query: ChatListQuery): Promise<ChatThreadList> {
    const owners = await this.chat.ownersFor(actor);
    const heads = await this.repo.threads(owners, query.filter === 'waiting');
    const ids = heads.map((h) => h.userId);
    const since = new Date(this.clock.now().getTime() - PROBLEM_DAYS * DAY_MS);
    const [cards, lasts, problems, waitingCount] = await Promise.all([
      this.people.describe(ids),
      this.repo.lastMessages(ids),
      this.history.undeliveredUsers(ids, since),
      this.repo.waitingCount(owners),
    ]);
    const q = query.q ? normalizeUz(query.q) : null;
    const items = heads.flatMap((h): ChatThreadRow[] => {
      const card = cards.get(h.userId);
      const last = lasts.get(h.userId);
      if (!card || !last) return [];
      if (query.filter === 'problems' && !problems.has(h.userId)) return [];
      if (q && !matches(card, q)) return [];
      return [
        {
          ...person(card),
          lastText: preview(last),
          lastAt: h.lastMessageAt.toISOString(),
          lastDirection: last.direction,
          waiting: h.waitingSince !== null,
          unread: h.waitingSince === null ? 0 : Math.max(1, h.unread),
          problem: problems.has(h.userId),
        },
      ];
    });
    return { items, waitingCount };
  }

  async waitingCount(actor: ChatActor): Promise<number> {
    return this.repo.waitingCount(await this.chat.ownersFor(actor));
  }

  /** Xodim: yozishma + bot shu odamga yuborgan xabarlar (FR-MSG-4). */
  async thread(actor: ChatActor, ownerId: string): Promise<ChatThread> {
    const card = await this.chat.visibleOwner(actor, ownerId);
    const [messages, bot, head] = await Promise.all([
      this.repo.messages(ownerId, THREAD_MESSAGES),
      this.history.historyFor(ownerId, THREAD_BOT_ITEMS),
      this.repo.head(ownerId),
    ]);
    const sent = await this.history.statusesOf(
      messages.filter((m) => m.direction === 'out').map((m) => replyDedupeKey(m.id)),
    );
    const items = [
      ...messages.map((m) => messageItem(m, true, deliveryOf(sent.get(replyDedupeKey(m.id))))),
      ...bot.map(staffBotItem),
    ].sort(byTime);
    return {
      person: {
        ...person(card),
        // Q-63: ota-ona telefoni ustozga yoʻq (oʻquvchiniki — kartochkasida ham bor)
        phone: actor.role === 'teacher' && card.role === 'guardian' ? null : card.phone,
        reachable: card.reachable,
        students: card.students,
      },
      waiting: Boolean(head?.waitingSince),
      items,
    };
  }

  /** Ota-ona/oʻquvchi: faqat yozishma (bosh sahifadagi «Xabarlar» qatori). */
  async mine(userId: string): Promise<MyChat> {
    const messages = await this.repo.messages(userId, THREAD_MESSAGES);
    return { items: messages.map((m) => messageItem(m, false)) };
  }

  /** Chat ekrani: yozishma bilan birga bot xabarlari va eʼlonlar ham (T-561). */
  async mineWithBot(userId: string, role: ChatActor['role']): Promise<MyChat> {
    const [{ items }, bot] = await Promise.all([
      this.mine(userId),
      this.history.historyFor(userId, THREAD_BOT_ITEMS),
    ]);
    const own = bot
      .filter((n) => !STAFF_TYPES.has(n.type))
      .map((n) => ownBotItem(n, role === 'guardian'));
    return { items: [...items, ...own].sort(byTime) };
  }

  async searchPeople(actor: ChatActor, q: string): Promise<ChatPerson[]> {
    const owners = await this.chat.ownersFor(actor);
    return (await this.people.search(q, owners)).map(person);
  }
}

function matches(card: PersonCard, q: string): boolean {
  const hay = [card.name, card.about ?? '', card.phone ?? ''].map(normalizeUz).join(' ');
  return (
    hay.includes(q) || (card.phone ?? '').replace(/\D/g, '').includes(q.replace(/\D/g, '') || '-')
  );
}
