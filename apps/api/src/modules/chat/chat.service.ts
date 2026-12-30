import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { CHAT_ACK_GAP_MINUTES, CHAT_HOURLY_ALERT_LIMIT, type ChatChannel } from '@lg/contracts';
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
import {
  type ChatContent,
  clean,
  contentColumns,
  copyOf,
  fileOf,
  isEmpty,
  mediaKindOf,
  messageIdOf,
  replyDedupeKey,
} from './chat-content.js';
import { ChatRepository, type WaitingChange } from './chat.repository.js';

export interface ChatActor {
  id: string;
  role: RequestUser['role'];
  pv: number;
}

const HOUR_MS = 3_600_000;

export interface ReplyInput {
  ctx: AuditContext;
  actor: ChatActor;
  ownerId: string;
  content: ChatContent;
  channel: ChatChannel;
  /** Mijoz kaliti: takror yuborish — bitta xabar. */
  key?: string | undefined;
}

/** `owner` — scope'i tekshirilgan suhbat egasi. */
export interface DeliverInput extends Omit<ReplyInput, 'ownerId'> {
  owner: PersonCard;
  waiting: WaitingChange;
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
    key?: string,
  ): Promise<{ ack: boolean }> {
    const c = clean(content);
    if (isEmpty(c)) throw new AppException(HttpStatus.BAD_REQUEST, 'VALIDATION_ERROR');
    const now = this.clock.now();
    const [recent, last] = await Promise.all([
      this.repo.inboundSince(owner.userId, new Date(now.getTime() - HOUR_MS)),
      this.repo.lastInbound(owner.userId, channel),
    ]);
    const { msg } = await this.repo.transaction((tx) =>
      this.repo.append(
        tx,
        {
          ...(key ? { id: messageIdOf(owner.userId, owner.userId, key) } : {}),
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
  async reply({ ownerId, ...input }: ReplyInput): Promise<string> {
    const owner = await this.visibleOwner(input.actor, ownerId);
    if (!owner.reachable) throw new AppException(HttpStatus.CONFLICT, 'CHAT_UNREACHABLE');
    return this.deliver({ ...input, owner, waiting: 'clear' });
  }

  /** Yozish va bot orqali yuborish; scope va ulanganlik — chaqiruvchida tekshirilgan. */
  async deliver(input: DeliverInput): Promise<string> {
    const { ctx, actor, owner, channel, key } = input;
    const c = clean(input.content);
    if (isEmpty(c)) throw new AppException(HttpStatus.BAD_REQUEST, 'VALIDATION_ERROR');
    const ownerId = owner.userId;
    const msg = await this.repo.transaction(async (tx) => {
      const { msg: row, isNew } = await this.repo.append(
        tx,
        {
          ...(key ? { id: messageIdOf(actor.id, ownerId, key) } : {}),
          threadUserId: ownerId,
          direction: 'out',
          authorId: actor.id,
          ...contentColumns(c),
          channel,
          createdAt: this.clock.now(),
        },
        input.waiting,
      );
      if (isNew)
        await this.audit.record(
          ctx,
          {
            action: 'chat.reply',
            entity: 'chat_message',
            entityId: row.id,
            after: { ownerId, channel },
          },
          tx,
        );
      return row;
    });
    // Takrorda ham chaqiriladi: birinchi urinish navbatgacha yetmagan boʻlsa shu yerda ketadi
    // (yetgan boʻlsa — `dedupeKey` ikkinchisini oʻtkazmaydi).
    await this.notifyOwner(actor, ownerId, msg.id, c);
    return msg.id;
  }

  private async notifyOwner(actor: ChatActor, userId: string, messageId: string, c: ChatContent) {
    const kind = mediaKindOf(c);
    await this.notifications.notify({
      userId,
      type: 'chat_reply',
      dedupeKey: replyDedupeKey(messageId),
      payload: {
        night: 'silent',
        title: actor.role === 'teacher' ? t.reply.teacherTitle : t.reply.title,
        body: [c.text ?? (kind && t.media[kind]), t.reply.footer].filter(Boolean).join('\n\n'),
        ...copyOf(c),
        ...(c.file
          ? fileOf({ fileId: c.file.id, fileName: c.file.name, image: c.file.kind === 'photo' })
          : {}),
      },
    });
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
