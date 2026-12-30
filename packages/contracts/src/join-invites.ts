import { z } from 'zod';
import { GUARDIAN_INVITE_START_PREFIX, GuardianInviteToken } from './guardian-invites.js';

/** T-558 (Q-147): oʻquvchi va guruh havolasi ham ota-onanikidek 7 kun ishlaydi. */
export const JOIN_INVITE_TTL_DAYS = 7;
/** `/start st_<token>` — oʻquvchining oʻzi, `/start g_<token>` — butun guruh. */
export const JOIN_INVITE_PREFIX = { student: 'st_', group: 'g_' } as const;
/** Bot havolalarining hamma turi (`/start <old qoʻshimcha><token>`). */
export const INVITE_START_PREFIXES = {
  guardian: GUARDIAN_INVITE_START_PREFIX,
  ...JOIN_INVITE_PREFIX,
} as const;
export const JoinInviteToken = GuardianInviteToken;

export const StudentInviteResult = z.object({ url: z.url(), expiresAt: z.string() });

/** Guruh havolasi: `none` — hali yoʻq yoki muddati oʻtgan, `off` — xodim oʻchirgan. */
export const GroupInvite = z.object({
  status: z.enum(['active', 'none', 'off']),
  url: z.string().nullable(),
  expiresAt: z.string().nullable(),
});
/** `replace` — eski havola shu zahoti ishlamay qoladi. */
export const OpenGroupInviteRequest = z.object({ replace: z.boolean().default(false) });

/** Chop etish: PDF — soʻragan xodimning bot chatiga. */
export const INVITE_SHEET_KINDS = ['guardian', 'student', 'group'] as const;
export const SendInviteSheetRequest = z.union([
  z.object({ studentId: z.uuid(), kind: z.enum(['guardian', 'student']) }),
  z.object({ groupId: z.uuid(), kind: z.enum(INVITE_SHEET_KINDS) }),
]);
export const SendInviteSheetResult = z.object({ status: z.literal('queued'), count: z.number() });

export const BotJoinInvitePeekRequest = z.object({ token: JoinInviteToken });
export const BotJoinInvitePeekResult = z.object({
  /** `null` — havola yoʻq, muddati oʻtgan, oʻchirilgan yoki oʻquvchi allaqachon ulangan. */
  kind: z.enum(['student', 'group']).nullable(),
  /** Oʻquvchi yoki guruh nomi. */
  name: z.string().optional(),
});

export type StudentInviteResult = z.infer<typeof StudentInviteResult>;
export type GroupInvite = z.infer<typeof GroupInvite>;
export type OpenGroupInviteRequest = z.output<typeof OpenGroupInviteRequest>;
export type SendInviteSheetRequest = z.infer<typeof SendInviteSheetRequest>;
export type SendInviteSheetResult = z.infer<typeof SendInviteSheetResult>;
export type BotJoinInvitePeekResult = z.infer<typeof BotJoinInvitePeekResult>;
