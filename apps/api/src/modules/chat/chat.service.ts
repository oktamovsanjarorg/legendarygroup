import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import {
  CHAT_ACK_GAP_MINUTES,
  CHAT_HOURLY_ALERT_LIMIT,
  type ChatChannel,
  type ChatMediaKind,
} from '@lg/contracts';
import type { Clock } from '@lg/domain';
import { chatMessages as t } from '@lg/i18n';
import { type AuditContext, AuditService } from '../../common/audit/audit.service.js';
import { CLOCK_TOKEN } from '../../common/clock/clock.tokens.js';
import { AppException } from '../../common/errors/app.exception.js';
import type { RequestUser } from '../auth/index.js';
import { NotificationsService } from '../notifications/index.js';
import { PermissionsService } from '../rbac/index.js';
import { PeopleDirectoryService, type PersonCard } from '../students/index.js';
import { ChatAlertService } from './chat-alert.service.js';
import { ChatRepository } from './chat.repository.js';

export interface ChatContent {
  text: string | null;
  media: { kind: ChatMediaKind; fileId: string } | null;
  /** Botga kelgan asl xabar — xodimga nusxa (media) uchun. */
  telegram?: { chatId: bigint; messageId: bigint };
}

export interface ChatActor {
  id: string;
  role: RequestUser['role'];
  pv: number;
}

const HOUR_MS = 3_600_000;
const TEXT_LIMIT = 4000;

const clean = (c: ChatContent): ChatContent => ({
  ...c,
  text: c.text?.trim().slice(0, TEXT_LIMIT) || null,
});

/** Xabar qatori: matn, media va (botdan boʻlsa) Telegram manzili. */
const contentColumns = (c: ChatContent) => ({
  text: c.text,
  mediaKind: c.media?.kind ?? null,
  mediaFileId: c.media?.fileId ?? null,
  telegramChatId: c.telegram?.chatId ?? null,
  telegramMessageId: c.telegram?.messageId ?? null,
});

/** Media javob Telegram'dan kelgan boʻlsa — egasiga asl xabar nusxasi (worker `copyMessage`). */
const copyOf = (c: ChatContent) =>
  c.media && c.telegram
    ? { copy: { fromChatId: String(c.telegram.chatId), messageId: Number(c.telegram.messageId) } }
    : {};

export interface ReplyInput {
  ctx: AuditContext;
  actor: ChatActor;
  ownerId: string;
  content: ChatContent;
  channel: ChatChannel;
}

/**
 * Xabarlar (ADR 0012): egasi yozadi → xodimlarga karta; xodim javobi → egasiga bot orqali.
 * Scope: `chat.handle` — hamma; `chat.handle_own` — ustozning hozirgi guruhlari (FR-MSG-5).
 */
@Injectable()
export class ChatService {
  constructor(
    @Inject(ChatRepository) private readonly repo: ChatRepository,
    @Inject(PeopleDirectoryService) private readonly people: PeopleDirectoryService,
    @Inject(NotificationsService) private readonly notifications: NotificationsService,
    @Inject(PermissionsService) private readonly permissions: PermissionsService,
    @Inject(ChatAlertService) private readonly alerts: ChatAlertService,
    @Inject(AuditService) private readonly audit: AuditService,
    @Inject(CLOCK_TOKEN) private readonly clock: Clock,
  ) {}

  /** Xodim koʻradigan suhbat egalari: `null` — hammasi. */
  async ownersFor(actor: ChatActor): Promise<string[] | null> {
    const perms = await this.permissions.forUser(actor.id, actor.role, actor.pv);
    if (perms.has('chat.handle')) return null;
    if (perms.has('chat.handle_own')) return this.people.ownersForTeacher(actor.id);
    throw new AppException(HttpStatus.FORBIDDEN, 'FORBIDDEN');
  }

  /** Begona yoki mavjud boʻlmagan suhbat — 404 (mavjudligi oshkor qilinmaydi). */
  async visibleOwner(actor: ChatActor, ownerId: string): Promise<PersonCard> {
    const owners = await this.ownersFor(actor);
    const card = (await this.people.describe([ownerId])).get(ownerId);
    if (!card || (owners && !owners.includes(ownerId)))
      throw new AppException(HttpStatus.NOT_FOUND, 'NOT_FOUND');
    return card;
  }

  /** Egasidan kelgan xabar. `ack` — «yetkazildi» deyish kerakmi (30 daqiqada bir). */
  async receive(
    owner: PersonCard,
    content: ChatContent,
    channel: Exclude<ChatChannel, 'web'>,
  ): Promise<{ ack: boolean }> {
    const c = clean(content);
    if (!c.text && !c.media) throw new AppException(HttpStatus.BAD_REQUEST, 'VALIDATION_ERROR');
    const now = this.clock.now();
    const [recent, last] = await Promise.all([
      this.repo.inboundSince(owner.userId, new Date(now.getTime() - HOUR_MS)),
      this.repo.lastInbound(owner.userId, channel),
    ]);
    const msg = await this.repo.transaction((tx) =>
      this.repo.append(
        tx,
        {
          threadUserId: owner.userId,
          direction: 'in',
          authorId: owner.userId,
          ...contentColumns(c),
          channel,
          createdAt: now,
        },
        'start',
      ),
    );
    // BR-47: spam — saqlanadi, lekin har biri xodimga karta boʻlib ketmaydi.
    if (recent < CHAT_HOURLY_ALERT_LIMIT) await this.alerts.toStaff(owner, msg);
    const gapMs = CHAT_ACK_GAP_MINUTES * 60_000;
    return { ack: !last || now.getTime() - last.getTime() > gapMs };
  }

  /** Xodim javobi (Mini App, web yoki Telegram Reply). */
  async reply({ ctx, actor, ownerId, content, channel }: ReplyInput): Promise<string> {
    const owner = await this.visibleOwner(actor, ownerId);
    if (!owner.reachable) throw new AppException(HttpStatus.CONFLICT, 'CHAT_UNREACHABLE');
    const c = clean(content);
    if (!c.text && !c.media) throw new AppException(HttpStatus.BAD_REQUEST, 'VALIDATION_ERROR');
    const now = this.clock.now();
    const msg = await this.repo.transaction(async (tx) => {
      const row = await this.repo.append(
        tx,
        {
          threadUserId: ownerId,
          direction: 'out',
          authorId: actor.id,
          ...contentColumns(c),
          channel,
          createdAt: now,
        },
        'clear',
      );
      const after = { ownerId, channel };
      await this.audit.record(
        ctx,
        { action: 'chat.reply', entity: 'chat_message', entityId: row.id, after },
        tx,
      );
      return row;
    });
    const media = c.media ? t.media[c.media.kind] : null;
    await this.notifications.notify({
      userId: ownerId,
      type: 'chat_reply',
      dedupeKey: `chat-reply-${msg.id}`,
      payload: {
        title: actor.role === 'teacher' ? t.reply.teacherTitle : t.reply.title,
        body: [c.text ?? media, t.reply.footer].filter(Boolean).join('\n\n'),
        ...copyOf(c),
      },
    });
    return msg.id;
  }

  /** «Javob shart emas» (FR-MSG-3). */
  async markHandled(ctx: AuditContext, actor: ChatActor, ownerId: string): Promise<void> {
    await this.visibleOwner(actor, ownerId);
    if (await this.repo.clearWaiting(ownerId))
      await this.audit.record(ctx, {
        action: 'chat.handled',
        entity: 'chat_thread',
        entityId: ownerId,
      });
  }
}
