import {
  NOTICE_FOLLOWS,
  type NoticeAudience,
  type NoticeFollower,
  type NoticeSettings,
  type NoticeType,
} from '@lg/contracts';

const isFollower = (type: NoticeType | NoticeFollower): type is NoticeFollower =>
  type in NOTICE_FOLLOWS;

/**
 * T-568: markaz sozlamasida shu xabar shu odamga boradimi. «Tuzatildi» xabarlari asosiysi bilan
 * birga yuradi; belgilanmagan tur — boradi; oʻquvchi va ota-ona ustuni mustaqil.
 */
export function noticeAllowed(
  rules: NoticeSettings,
  audience: NoticeAudience,
  type: NoticeType | NoticeFollower,
): boolean {
  const row = isFollower(type) ? NOTICE_FOLLOWS[type] : type;
  const column: Partial<Record<NoticeType, boolean>> = rules[audience];
  return column[row] ?? true;
}
