import { createHash, createHmac, randomBytes } from 'node:crypto';
import { INVITE_START_PREFIXES } from '@lg/contracts';

/** Bazada faqat xesh: baza nusxasi qoʻlga tushsa ham havola tiklanmaydi. */
export const hashToken = (token: string): string =>
  createHash('sha256').update(token).digest('hex');

export const randomToken = (): string => randomBytes(24).toString('base64url');

/**
 * Guruh havolasi 7 kun davomida bir xil koʻrinishi kerak (devorga osilgan QR), lekin bazada tokenning
 * oʻzi yoʻq: u har safar server siri va yozuv IDʼsidan hisoblanadi (192 bit).
 */
export const derivedToken = (secret: string, inviteId: string): string =>
  createHmac('sha256', secret).update(`join-invite:${inviteId}`).digest('base64url').slice(0, 32);

export const inviteUrl = (
  bot: string,
  kind: keyof typeof INVITE_START_PREFIXES,
  token: string,
): string => `https://t.me/${bot}?start=${INVITE_START_PREFIXES[kind]}${token}`;
