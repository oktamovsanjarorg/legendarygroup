import { Inject, Injectable } from '@nestjs/common';
import type { ChatMessageRow } from '@lg/db';
import { chatMessages as t } from '@lg/i18n';
import { NotificationsService } from '../notifications/index.js';
import { StaffDirectoryService } from '../rbac/index.js';
import { PeopleDirectoryService, type PersonCard } from '../students/index.js';
import { fileOf } from './chat-content.js';

/** Telegram xabari 4096 belgi; sarlavha va izoh uchun joy qoladi. */
const BODY_LIMIT = 3000;

/** Belgi (emoji) boʻyicha qisqartirish — UTF-16 juftligi boʻlinmaydi. */
export const cut = (s: string, n: number): string => {
  const chars = Array.from(s);
  return chars.length > n ? `${chars.slice(0, n).join('')}…` : s;
};

/**
 * ADR 0012 §3: egasi yozgan xabar — xodimlarga karta (`chat_message`). Kimga: rahbarlar
 * (Admin, Director) + bolaning hozirgi asosiy ustozi. Media boʻlsa — asl xabar nusxasi kartadan
 * keyin (worker `copyMessage`). Reply — `notifications.telegram_message_id` orqali.
 */
@Injectable()
export class ChatAlertService {
  constructor(
    @Inject(NotificationsService) private readonly notifications: NotificationsService,
    @Inject(StaffDirectoryService) private readonly staff: StaffDirectoryService,
    @Inject(PeopleDirectoryService) private readonly people: PeopleDirectoryService,
  ) {}

  async recipients(ownerUserId: string): Promise<string[]> {
    const [managers, teachers] = await Promise.all([
      this.staff.linkedManagerIds(['admin', 'director']),
      this.people.mainTeachersOf(ownerUserId),
    ]);
    return [...new Set([...managers, ...teachers])].filter((id) => id !== ownerUserId);
  }

  async toStaff(owner: PersonCard, msg: ChatMessageRow): Promise<void> {
    const title = t.card.title.replace('{name}', owner.name).replace('{role}', t.roles[owner.role]);
    const about = owner.about
      ? (owner.role === 'guardian' ? t.card.guardianAbout : t.card.studentAbout).replace(
          '{about}',
          owner.about,
        )
      : null;
    const media = msg.mediaKind ? t.media[msg.mediaKind] : null;
    const text = msg.text ? cut(msg.text, BODY_LIMIT) : null;
    const footer = msg.channel === 'app' ? `${t.card.footer}\n${t.card.fromApp}` : t.card.footer;
    const body = [about, [media, text].filter(Boolean).join('\n'), footer]
      .filter(Boolean)
      .join('\n\n');
    const copy =
      msg.mediaFileId && msg.telegramChatId && msg.telegramMessageId
        ? { fromChatId: String(msg.telegramChatId), messageId: Number(msg.telegramMessageId) }
        : null;
    const file = fileOf({ ...msg, image: msg.mediaKind === 'photo' });
    for (const userId of await this.recipients(owner.userId))
      await this.notifications.notify({
        userId,
        type: 'chat_message',
        dedupeKey: `chat-${msg.id}-${userId}`,
        payload: {
          title,
          body,
          ownerId: owner.userId,
          messageId: msg.id,
          ...(copy ? { copy } : {}),
          ...file,
        },
      });
  }
}
