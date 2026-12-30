import { afterQuietHours } from '@lg/domain';

/**
 * Sokin soat (22:00–08:00, Toshkent) qoidasi, `payload.night`:
 * `defer` — 08:00 gacha kutadi; `silent` — darhol, lekin ovozsiz. Belgisiz xabar — odatdagidek.
 * `payload.sendAt` — bundan oldin yuborilmaydigan vaqt (kutayotgan xabar qotgan sanalmaydi).
 */
export function sendAtOf(payload: Record<string, unknown>, now: Date): Date | null {
  const asked = typeof payload.sendAt === 'string' ? new Date(payload.sendAt) : now;
  const from = asked > now ? asked : now;
  const at = payload.night === 'defer' ? afterQuietHours(from) : from;
  return at > now ? at : null;
}

export const isHushed = (payload: Record<string, unknown>): boolean =>
  payload.night === 'silent' || payload.night === 'defer';
