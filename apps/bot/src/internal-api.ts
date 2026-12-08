import {
  BotGuardianContactResult,
  BotGuardianInviteAcceptResult,
  BotGuardianInvitePeekResult,
  type BotGuardianContactResult as GuardianContactResult,
  BotStudentLinkResult,
  BotStudentPhoneLinkResult,
  BotTelegramStatusResult,
  type BotTelegramStatusResult as StatusResult,
  TelegramLoginConfirmResult,
  TelegramContactResult,
  type TelegramContactResult as ContactResult,
} from '@lg/contracts';
import type { z } from 'zod';
import type { BotEnv } from './env.js';

/** Bot → API ichki chaqiruvlari (bot DB'ga tegmaydi — 03 §2). Testda — fake. */
export interface InternalApi {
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
  /** Oʻquvchini shaxsiy kod orqali bogʻlash (T-126). */
  linkStudent(input: {
    telegramId: number;
    phone: string;
    code: string;
  }): Promise<BotStudentLinkResult>;
  /** T-221: oʻquvchini faqat oʻz raqami bilan (kodsiz) bogʻlash. */
  linkStudentByPhone(input: {
    telegramId: number;
    phone: string;
  }): Promise<BotStudentPhoneLinkResult>;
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
  /** T-223: qoʻlda yozilgan raqam — faqat admin soʻrovi. */
  requestGuardianByTypedPhone(input: {
    telegramId: number;
    phone: string;
    fullName: string;
    username?: string;
  }): Promise<GuardianContactResult>;
  /** "Telegram orqali kirish" tasdig'i — tugmani bosgan akkaunt xodimniki bo'lsa `true`. */
  confirmTelegramLogin(challengeId: string, telegramId: number): Promise<boolean>;
}

type Fetch = typeof fetch;

type Post = <S extends z.ZodType>(path: string, body: unknown, schema: S) => Promise<z.output<S>>;

function makePost(
  env: Pick<BotEnv, 'API_INTERNAL_URL' | 'INTERNAL_API_TOKEN'>,
  fetchFn: Fetch,
): Post {
  return async <S extends z.ZodType>(
    path: string,
    body: unknown,
    schema: S,
  ): Promise<z.output<S>> => {
    const res = await fetchFn(`${env.API_INTERNAL_URL.replace(/\/$/, '')}/internal/${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-internal-token': env.INTERNAL_API_TOKEN },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10_000),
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
    linkStudent: (input) =>
      post(
        'student/link',
        { ...input, telegramId: String(input.telegramId) },
        BotStudentLinkResult,
      ),
    linkStudentByPhone: (input) =>
      post(
        'student/link-by-phone',
        { ...input, telegramId: String(input.telegramId) },
        BotStudentPhoneLinkResult,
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
