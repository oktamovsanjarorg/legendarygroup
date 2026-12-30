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

/** Roʻyxat filtridagi belgilar (T-561); qarz va tekinlik — faqat pul ruxsati borlarga. */
export const CHAT_TAGS = ['debtor', 'unlinked', 'noParent', 'free', 'fresh', 'left'] as const;
export type ChatTag = (typeof CHAT_TAGS)[number];

/** Xodim yozganining yoki bot xabarining holati: navbatda, yetdi, yetmadi, bot toʻxtatilgan. */
export const CHAT_DELIVERIES = ['pending', 'sent', 'failed', 'blocked'] as const;
export type ChatDelivery = (typeof CHAT_DELIVERIES)[number];

/** Matn, `chat` maqsadli yuklangan fayl yoki ikkalasi. */
export const ChatSendSchema = z
  .object({
    text: z.string().trim().max(CHAT_TEXT_MAX).default(''),
    fileId: z.string().uuid().optional(),
    fileName: z.string().trim().min(1).max(200).optional(),
    /** Takroriy bosish yoki qayta urinish — bitta xabar. */
    key: z.string().uuid().optional(),
  })
  .refine((v) => v.text !== '' || v.fileId !== undefined, { path: ['text'] });
export type ChatSendRequest = z.infer<typeof ChatSendSchema>;

export const CHAT_MANY_MAX = 500;
/** «Bir nechtasini tanlash»: tanlanganlarning har biriga alohida xabar. */
export const ChatSendManySchema = z.object({
  userIds: z.array(z.string().uuid()).min(1).max(CHAT_MANY_MAX),
  text: z.string().trim().min(1).max(CHAT_TEXT_MAX),
  key: z.string().uuid(),
});
export type ChatSendManyRequest = z.infer<typeof ChatSendManySchema>;
export const ChatSendManyResultSchema = z.object({
  sent: z.number().int().nonnegative(),
  /** Botni toʻxtatgan yoki ulanmagan — yetmaydi. */
  missed: z.number().int().nonnegative(),
});
export type ChatSendManyResult = z.infer<typeof ChatSendManyResultSchema>;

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
  /** Ilovadan biriktirilgan fayl nomi. */
  fileName: z.string().nullable(),
  /** Faqat xodimga; egasi yozganida — `null`. */
  delivery: z.enum(CHAT_DELIVERIES).nullable(),
  /** Bot xabari — eʼlon. */
  announcement: z.boolean(),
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

/** «Xabarlar» roʻyxatidagi odam (T-561): botga kirgan har kim va (xodimga) ulanmagan oʻquvchilar. */
export const ChatInboxRowSchema = z.object({
  /** Ulanmagan oʻquvchida — `null`: yozib boʻlmaydi, kartasi ochiladi. */
  userId: z.string().uuid().nullable(),
  /** Oʻquvchining oʻzi; ota-onada — `null`. */
  studentId: z.string().uuid().nullable(),
  name: z.string(),
  role: z.enum(CHAT_PERSON_ROLES),
  /** Ota-onaning farzandlari (toʻliq ismi). */
  children: z.array(z.string()),
  groupIds: z.array(z.string().uuid()),
  tags: z.array(z.enum(CHAT_TAGS)),
  /** Oxirgi xabar; hali yozishma boʻlmasa — `null`. */
  last: z
    .object({
      text: z.string(),
      mediaKind: z.enum(CHAT_MEDIA_KINDS).nullable(),
      direction: z.enum(CHAT_DIRECTIONS),
      /** Xodim yozgani egasiga yetgan. */
      delivered: z.boolean(),
      at: z.string(),
    })
    .nullable(),
  /** Javob kutayotgan xabarlar soni (BR-47). */
  unread: z.number().int().nonnegative(),
  /** Oxirgi 7 kunda bot xabari yetib bormagan. */
  problem: z.boolean(),
});
export type ChatInboxRow = z.infer<typeof ChatInboxRowSchema>;

export const ChatInboxSchema = z.object({
  items: z.array(ChatInboxRowSchema),
  /** Filtr uchun: xodim koʻradigan hozirgi guruhlar. */
  groups: z.array(z.object({ id: z.string().uuid(), name: z.string() })),
  /** Shu xodimga maʼnoli teglar (ustozda qarz, tekinlik, ulanmagan yoʻq). */
  tags: z.array(z.enum(CHAT_TAGS)),
});
export type ChatInbox = z.infer<typeof ChatInboxSchema>;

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
