import {
  type AbsenceReasonKind,
  type BotExcelActionRequest,
  BotExcelReply,
  BotAbsenceAnswerResult,
  BotAbsenceNoticeResult,
  BotAbsenceOptionsResult,
  BotChatInboxResult,
  BotGuardianContactResult,
  BotGuardianInviteAcceptResult,
  BotGuardianInvitePeekResult,
  type BotGuardianContactResult as GuardianContactResult,
  BotJoinDecideResult,
  BotJoinInvitePeekResult,
  BotJoinResult,
  BotSelfInviteResult,
  BotTelegramStatusResult,
  type BotTelegramStatusResult as StatusResult,
  type ChatMediaKind,
  TelegramLoginConfirmResult,
  TelegramContactResult,
  type TelegramContactResult as ContactResult,
} from '@lg/contracts';
import { z } from 'zod';
import type { BotEnv } from './env.js';

/** Bot → API ichki chaqiruvlari (bot DB'ga tegmaydi — 03 §2). Testda — fake. */
export interface InternalApi {
  /** T-523: foydalanuvchi botga yozdi (/start) yoki blokdan chiqardi — «bloklagan» belgisi olinadi. */
  markReachable?(telegramId: number): Promise<void>;
  shareContact(input: {
    telegramId: number;
    phone: string;
    username?: string;
  }): Promise<ContactResult>;
  checkStatus(telegramId: number): Promise<StatusResult>;
  /** `createRequest: false` — raqam topilmasa soʻrov yaratilmaydi (`not_found`). */
  shareGuardianContact(input: {
    telegramId: number;
    phone: string;
    fullName: string;
    username?: string;
    createRequest?: boolean;
  }): Promise<GuardianContactResult>;
  /** T-222: ota-ona taklif havolasi — amal qiladimi va kimning farzandi. */
  peekGuardianInvite(token: string): Promise<z.output<typeof BotGuardianInvitePeekResult>>;
  /** T-222: havola egasi raqamini ulashdi — ota-ona sifatida bogʻlash. */
  acceptGuardianInvite(input: {
    token: string;
    telegramId: number;
    phone: string;
    fullName: string;
    username?: string;
    phoneVerified?: boolean;
  }): Promise<z.output<typeof BotGuardianInviteAcceptResult>>;
  /** T-558: `/start st_…` yoki `g_…` — kimning havolasi. */
  peekJoinInvite(token: string): Promise<BotJoinInvitePeekResult>;
  /** T-223: qoʻlda yozilgan raqam — faqat admin soʻrovi. */
  requestGuardianByTypedPhone(input: {
    telegramId: number;
    phone: string;
    fullName: string;
    username?: string;
  }): Promise<GuardianContactResult>;
  /** T-229: havolasiz kelgan oʻquvchi — ism + raqam. */
  join(input: {
    telegramId: number;
    username?: string;
    fullName: string;
    phone: string;
    phoneVerified: boolean;
    /** T-558: `/start st_…` yoki `g_…` bilan kelgan. */
    inviteToken?: string;
  }): Promise<z.output<typeof BotJoinResult>>;
  /** T-229: ustoz kartadagi tugmani bosdi. */
  decideJoin(telegramId: number, data: string): Promise<z.output<typeof BotJoinDecideResult>>;
  /** T-229: oʻquvchi «Ota-onangizni ulang». */
  selfInvite(telegramId: number): Promise<z.output<typeof BotSelfInviteResult>>;
  /** ADR 0012: botga kelgan xabar — yozishmaga yoki xodim javobi. */
  chatInbox(input: {
    telegramId: number;
    messageId: number;
    text: string | null;
    media: { kind: ChatMediaKind; fileId: string } | null;
    replyTo: number | null;
    unsupported: boolean;
  }): Promise<z.output<typeof BotChatInboxResult>>;
  /** T-584: botga kelgan Excel fayl — xodimniki boʻlsa, test natijasi; aks holda `skip`. */
  excelFile(input: {
    telegramId: number;
    fileId: string;
    fileName: string;
    fileSize: number | null;
  }): Promise<BotExcelReply>;
  /** T-584: fayl xabaridagi tugma yoki soʻralgan matn. */
  excelAction(
    input: Omit<BotExcelActionRequest, 'telegramId'> & { telegramId: number },
  ): Promise<BotExcelReply>;
  /** BR-31a: «Nega kelmadi?» javobi. */
  answerAbsence(input: {
    telegramId: number;
    askId: string;
    kind: AbsenceReasonKind;
    text?: string;
  }): Promise<BotAbsenceAnswerResult>;
  /** FR-ATT-7: «Darsga kelolmayman» — kim uchun va qaysi kunlar. */
  absenceOptions(telegramId: number): Promise<BotAbsenceOptionsResult>;
  sendAbsence(input: {
    telegramId: number;
    studentId: string;
    date: string;
    kind: AbsenceReasonKind;
    text?: string;
  }): Promise<BotAbsenceNoticeResult>;
  /** "Telegram orqali kirish" tasdig'i — tugmani bosgan akkaunt xodimniki bo'lsa `true`. */
  confirmTelegramLogin(challengeId: string, telegramId: number): Promise<boolean>;
}

type Fetch = typeof fetch;

type Post = <S extends z.ZodType>(
  path: string,
  body: unknown,
  schema: S,
  timeoutMs?: number,
) => Promise<z.output<S>>;

const TIMEOUT_MS = 10_000;
/** Faylni yuklab olish, oʻqish va jadval tayyorlash — odatdagidan uzoqroq. */
const FILE_TIMEOUT_MS = 40_000;

function makePost(
  env: Pick<BotEnv, 'API_INTERNAL_URL' | 'INTERNAL_API_TOKEN'>,
  fetchFn: Fetch,
): Post {
  return async <S extends z.ZodType>(
    path: string,
    body: unknown,
    schema: S,
    timeoutMs = TIMEOUT_MS,
  ): Promise<z.output<S>> => {
    const res = await fetchFn(`${env.API_INTERNAL_URL.replace(/\/$/, '')}/internal/${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-internal-token': env.INTERNAL_API_TOKEN },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) throw new Error(`internal API ${path}: ${res.status}`);
    return schema.parse(await res.json());
  };
}

export function createInternalApi(
  env: Pick<BotEnv, 'API_INTERNAL_URL' | 'INTERNAL_API_TOKEN'>,
  fetchFn: Fetch = (...a) => fetch(...a),
): InternalApi {
  const post = makePost(env, fetchFn);
  return {
    shareContact: (input) =>
      post(
        'staff/contact',
        { ...input, telegramId: String(input.telegramId) },
        TelegramContactResult,
      ),
    checkStatus: (telegramId) =>
      post('guardian/status', { telegramId: String(telegramId) }, BotTelegramStatusResult),
    shareGuardianContact: (input) =>
      post(
        'guardian/contact',
        { ...input, telegramId: String(input.telegramId) },
        BotGuardianContactResult,
      ),
    peekGuardianInvite: (token) =>
      post('guardian-invite/peek', { token }, BotGuardianInvitePeekResult),
    acceptGuardianInvite: (input) =>
      post(
        'guardian-invite/accept',
        { ...input, telegramId: String(input.telegramId) },
        BotGuardianInviteAcceptResult,
      ),
    requestGuardianByTypedPhone: (input) =>
      post(
        'guardian/request',
        { ...input, telegramId: String(input.telegramId) },
        BotGuardianContactResult,
      ),
    ...joinApi(post),
    ...reachableApi(post),
    ...absenceApi(post),
    ...excelApi(post),
    chatInbox: (input) =>
      post('chat/inbox', { ...input, telegramId: String(input.telegramId) }, BotChatInboxResult),
    confirmTelegramLogin: async (challengeId, telegramId) =>
      (
        await post(
          'auth/telegram/confirm',
          { challengeId, telegramId: String(telegramId) },
          TelegramLoginConfirmResult,
        )
      ).confirmed,
  };
}

/** T-584: Excel fayldan test natijasi. */
function excelApi(post: Post): Pick<InternalApi, 'excelFile' | 'excelAction'> {
  const send = <T extends { telegramId: number }>(path: string, input: T) =>
    post(
      `test-excel/${path}`,
      { ...input, telegramId: String(input.telegramId) },
      BotExcelReply,
      FILE_TIMEOUT_MS,
    );
  return {
    excelFile: (input) => send('file', input),
    excelAction: (input) => send('action', input),
  };
}

/** T-229: oʻquvchi soʻrovi, ustoz qarori, oʻquvchining ota-ona havolasi. */
function joinApi(
  post: Post,
): Pick<InternalApi, 'join' | 'decideJoin' | 'selfInvite' | 'peekJoinInvite'> {
  return {
    peekJoinInvite: (token) => post('join-invite/peek', { token }, BotJoinInvitePeekResult),
    join: (input) =>
      post('join', { ...input, telegramId: String(input.telegramId) }, BotJoinResult),
    decideJoin: (telegramId, data) =>
      post('join/decide', { telegramId: String(telegramId), data }, BotJoinDecideResult),
    selfInvite: (telegramId) =>
      post('join/invite', { telegramId: String(telegramId) }, BotSelfInviteResult),
  };
}

/** T-523: foydalanuvchi botga yozdi — «botni bloklagan» belgisi olinadi. */
function reachableApi(post: Post): Pick<InternalApi, 'markReachable'> {
  return {
    markReachable: async (telegramId) => {
      await post('bot-blocks/reachable', { telegramId: String(telegramId) }, z.object({}).loose());
    },
  };
}

/** BR-31a, FR-ATT-7: kelmaslik sababi (keyin va oldindan). */
function absenceApi(
  post: Post,
): Pick<InternalApi, 'answerAbsence' | 'absenceOptions' | 'sendAbsence'> {
  return {
    answerAbsence: (input) =>
      post(
        'absence/answer',
        { ...input, telegramId: String(input.telegramId) },
        BotAbsenceAnswerResult,
      ),
    absenceOptions: (telegramId) =>
      post('absence/options', { telegramId: String(telegramId) }, BotAbsenceOptionsResult),
    sendAbsence: (input) =>
      post(
        'absence/notice',
        { ...input, telegramId: String(input.telegramId) },
        BotAbsenceNoticeResult,
      ),
  };
}
