import { Inject, Injectable } from '@nestjs/common';
import type {
  ChatItem,
  ChatListQuery,
  ChatPerson,
  ChatThread,
  ChatThreadList,
  ChatThreadRow,
  MyChat,
} from '@lg/contracts';
import type { ChatMessageRow } from '@lg/db';
import type { Clock } from '@lg/domain';
import { chatMessages as t, normalizeUz } from '@lg/i18n';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { NotificationHistoryService } from '../notifications/index.js';
import { PeopleDirectoryService, type PersonCard } from '../students/index.js';
import { ChatRepository, type MessageWithAuthor } from './chat.repository.js';
import { type ChatActor, ChatService } from './chat.service.js';

const THREAD_MESSAGES = 200;
const THREAD_BOT_ITEMS = 100;
const PROBLEM_DAYS = 7;
const DAY_MS = 86_400_000;

const preview = (m: ChatMessageRow): string =>
  (m.text?.trim() || (m.mediaKind ? t.media[m.mediaKind] : '')).slice(0, 140);

const person = (c: PersonCard): ChatPerson => ({
  userId: c.userId,
  name: c.name,
  role: c.role,
  about: c.about,
});

function messageItem(m: MessageWithAuthor, staffView: boolean): ChatItem {
  return {
    id: m.id,
    kind: 'message',
    direction: m.direction,
    text: m.text,
    mediaKind: m.mediaKind,
    // Ota-ona/oʻquvchiga xodim ismi emas — «Markaz» (ADR 0012).
    authorName: m.direction === 'out' ? (staffView ? m.authorName : null) : null,
    channel: m.channel,
    createdAt: m.createdAt.toISOString(),
  };
}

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
    const botItems = bot.map((n): ChatItem => ({
      id: `n:${n.id}`,
      kind: n.status === 'failed' || n.status === 'blocked' ? 'undelivered' : 'bot',
      direction: 'out',
      text: [n.title, n.body].filter(Boolean).join('\n'),
      mediaKind: null,
      authorName: null,
      channel: 'bot',
      createdAt: n.createdAt.toISOString(),
    }));
    const items = [...messages.map((m) => messageItem(m, true)), ...botItems].sort((a, b) =>
      a.createdAt.localeCompare(b.createdAt),
    );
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

  /** Ota-ona/oʻquvchi: faqat yozishma (bot xabarlari uning Telegram'ida bor). */
  async mine(userId: string): Promise<MyChat> {
    const messages = await this.repo.messages(userId, THREAD_MESSAGES);
    return { items: messages.map((m) => messageItem(m, false)) };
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
