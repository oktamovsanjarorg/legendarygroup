import { createHash } from 'node:crypto';
import type { ChatMediaKind } from '@lg/contracts';

/** Ilovadan biriktirilgan (📎), egasi va maqsadi tekshirilgan fayl — `ChatFileService.attach`. */
export interface ChatFile {
  id: string;
  name: string;
  kind: 'photo' | 'document';
}

export interface ChatContent {
  text: string | null;
  /** Telegram'dan kelgan media (`file_id`). */
  media: { kind: ChatMediaKind; fileId: string } | null;
  file?: ChatFile | null;
  /** Botga kelgan asl xabar — xodimga nusxa (media) uchun. */
  telegram?: { chatId: bigint; messageId: bigint };
}

const TEXT_LIMIT = 4000;

export const clean = (c: ChatContent): ChatContent => ({
  ...c,
  text: c.text?.trim().slice(0, TEXT_LIMIT) || null,
});

export const isEmpty = (c: ChatContent): boolean => !c.text && !c.media && !c.file;

export const mediaKindOf = (c: ChatContent): ChatMediaKind | null =>
  c.file?.kind ?? c.media?.kind ?? null;

/** Xabar qatori: matn, media va (botdan boʻlsa) Telegram manzili. */
export const contentColumns = (c: ChatContent) => ({
  text: c.text,
  mediaKind: mediaKindOf(c),
  mediaFileId: c.media?.fileId ?? null,
  fileId: c.file?.id ?? null,
  fileName: c.file?.name ?? null,
  telegramChatId: c.telegram?.chatId ?? null,
  telegramMessageId: c.telegram?.messageId ?? null,
});

/** Media javob Telegram'dan kelgan boʻlsa — egasiga asl xabar nusxasi (worker `copyMessage`). */
export const copyOf = (c: ChatContent) =>
  c.media && c.telegram
    ? { copy: { fromChatId: String(c.telegram.chatId), messageId: Number(c.telegram.messageId) } }
    : {};

/** Biriktirilgan faylni bot alohida xabar qilib yuboradi (`NotificationsService.enqueue`). */
export const fileOf = (f: { fileId: string | null; fileName: string | null; image: boolean }) =>
  f.fileId
    ? {
        fileId: f.fileId,
        fileType: f.image ? 'image' : 'document',
        ...(f.fileName ? { fileName: f.fileName } : {}),
      }
    : {};

/**
 * Bir yuborishning xabar ID'si: kim, kimga va mijoz kaliti bir xil boʻlsa — bir xil ID, shuning
 * uchun qayta bosish yoki tarmoq uzilib qayta urinish ikkinchi xabar yaratmaydi.
 */
export function messageIdOf(authorId: string, ownerId: string, key: string): string {
  const h = createHash('sha256').update(`${authorId}:${ownerId}:${key}`).digest('hex');
  const variant = ((parseInt(h.slice(16, 18), 16) & 0x3f) | 0x80).toString(16);
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-8${h.slice(13, 16)}-${variant}${h.slice(18, 20)}-${h.slice(20, 32)}`;
}

export const replyDedupeKey = (messageId: string): string => `chat-reply-${messageId}`;
