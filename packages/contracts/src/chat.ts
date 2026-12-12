import { z } from 'zod';

/** Xabarlar (ADR 0012): ota-ona/oʻquvchi bilan bitta uzluksiz yozishma. */
export const CHAT_DIRECTIONS = ['in', 'out'] as const;
export type ChatDirection = (typeof CHAT_DIRECTIONS)[number];

/** Qayerdan yozilgan: bot (Telegram), Mini App yoki web panel. */
export const CHAT_CHANNELS = ['bot', 'app', 'web'] as const;
export type ChatChannel = (typeof CHAT_CHANNELS)[number];

/** Telegram'dan kelgan media turi (fayl oʻzi saqlanmaydi — `file_id`). */
export const CHAT_MEDIA_KINDS = ['photo', 'voice', 'video', 'document', 'audio'] as const;
export type ChatMediaKind = (typeof CHAT_MEDIA_KINDS)[number];

export const CHAT_TEXT_MAX = 3000;
/** Bir soatda shundan koʻp kiruvchi xabar — saqlanadi, xodimga karta ketmaydi (BR-47). */
export const CHAT_HOURLY_ALERT_LIMIT = 30;
/** Shu vaqt ichida yana yozsa «yetkazildi» qayta aytilmaydi (FR-MSG-1). */
export const CHAT_ACK_GAP_MINUTES = 30;

export const CHAT_LIST_FILTERS = ['all', 'waiting', 'problems'] as const;
export type ChatListFilter = (typeof CHAT_LIST_FILTERS)[number];

/** Vaqt chizigʻidagi element turi: yozishma, bot xabari yoki yetib bormagan bot xabari. */
export const CHAT_ITEM_KINDS = ['message', 'bot', 'undelivered'] as const;
export type ChatItemKind = (typeof CHAT_ITEM_KINDS)[number];

export const CHAT_PERSON_ROLES = ['guardian', 'student'] as const;
export type ChatPersonRole = (typeof CHAT_PERSON_ROLES)[number];

export const ChatSendSchema = z.object({
  text: z.string().trim().min(1).max(CHAT_TEXT_MAX),
});
export type ChatSendRequest = z.infer<typeof ChatSendSchema>;

export const ChatListQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  filter: z.enum(CHAT_LIST_FILTERS).default('all'),
});
export type ChatListQuery = z.infer<typeof ChatListQuerySchema>;

export const ChatPeopleQuerySchema = z.object({
  q: z.string().trim().min(2).max(100),
});
export type ChatPeopleQuery = z.infer<typeof ChatPeopleQuerySchema>;

export const ChatItemSchema = z.object({
  id: z.string(),
  kind: z.enum(CHAT_ITEM_KINDS),
  direction: z.enum(CHAT_DIRECTIONS),
  text: z.string().nullable(),
  mediaKind: z.enum(CHAT_MEDIA_KINDS).nullable(),
  /** `out` xabarda: xodim ismi (ota-onaga — «Markaz»). */
  authorName: z.string().nullable(),
  channel: z.enum(CHAT_CHANNELS).nullable(),
  createdAt: z.string(),
});
export type ChatItem = z.infer<typeof ChatItemSchema>;

/** Kim bilan yozishma: ota-onada farzandlari, oʻquvchida — oʻzi. */
export const ChatPersonSchema = z.object({
  userId: z.string().uuid(),
  name: z.string(),
  role: z.enum(CHAT_PERSON_ROLES),
  /** «Farzandi: Ali · Matematika-1» yoki oʻquvchining guruhi. */
  about: z.string().nullable(),
});
export type ChatPerson = z.infer<typeof ChatPersonSchema>;

export const ChatThreadRowSchema = ChatPersonSchema.extend({
  lastText: z.string(),
  lastAt: z.string(),
  lastDirection: z.enum(CHAT_DIRECTIONS),
  /** Javob kutilyapti (BR-47). */
  waiting: z.boolean(),
  /** Javob kutayotgan xabarlar soni (kutmasa — 0). */
  unread: z.number().int().nonnegative(),
  /** Oxirgi 7 kunda bot xabari yetib bormagan. */
  problem: z.boolean(),
});
export type ChatThreadRow = z.infer<typeof ChatThreadRowSchema>;

export const ChatThreadListSchema = z.object({
  items: z.array(ChatThreadRowSchema),
  waitingCount: z.number().int().nonnegative(),
});
export type ChatThreadList = z.infer<typeof ChatThreadListSchema>;

export const ChatThreadSchema = z.object({
  person: ChatPersonSchema.extend({
    phone: z.string().nullable(),
    /** Botga ulangan — xabar yetib boradi. */
    reachable: z.boolean(),
    students: z.array(z.object({ studentId: z.string().uuid(), name: z.string() })),
  }),
  waiting: z.boolean(),
  items: z.array(ChatItemSchema),
});
export type ChatThread = z.infer<typeof ChatThreadSchema>;

/** Ota-ona/oʻquvchining oʻz yozishmasi. */
export const MyChatSchema = z.object({
  items: z.array(ChatItemSchema),
});
export type MyChat = z.infer<typeof MyChatSchema>;

export const ChatWaitingCountSchema = z.object({ waitingCount: z.number().int().nonnegative() });
export type ChatWaitingCount = z.infer<typeof ChatWaitingCountSchema>;

/** Bot → API (ADR 0012): botga kelgan, boshqa ishlovchilar olmagan xabar. */
export const BotChatInboxRequest = z.object({
  telegramId: z.coerce.bigint().positive(),
  messageId: z.coerce.bigint().positive(),
  text: z.string().max(5000).nullish(),
  media: z.object({ kind: z.enum(CHAT_MEDIA_KINDS), fileId: z.string().min(1).max(300) }).nullish(),
  /** Xodim kartaga Reply qilgan boʻlsa — kartaning `message_id`si. */
  replyTo: z.coerce.bigint().positive().nullish(),
  /** Stiker, dumaloq video va h.k. — saqlanmaydi. */
  unsupported: z.boolean().optional(),
});
export type BotChatInboxRequest = z.output<typeof BotChatInboxRequest>;

export const BotChatInboxResult = z.object({
  /**
   * `ack` — ota-ona/oʻquvchi xabari saqlandi, «yetkazildi» deyiladi; `ok` — saqlandi, jim;
   * `sent` — xodim javobi yuborildi (`name`); `skip` — bu xabar suhbat emas (bot oʻzi javob beradi);
   * `unsupported`, `gone` (karta suhbati topilmadi), `unreachable` (egasi botda yoʻq).
   */
  status: z.enum(['ack', 'ok', 'sent', 'skip', 'unsupported', 'gone', 'unreachable']),
  name: z.string().optional(),
  /** Ota-ona rasm yubordi — chek boʻlsa ilovadan yuborish eslatmasi (Q-140). */
  receiptHint: z.boolean().optional(),
});
export type BotChatInboxResult = z.infer<typeof BotChatInboxResult>;
