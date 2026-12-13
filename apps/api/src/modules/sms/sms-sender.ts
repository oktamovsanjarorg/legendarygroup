/**
 * T-314 (LEGENDARY_CORE_PLAN §3): SMS yuboruvchi interfeysi. Provayder (Eskiz — T-315) shu interfeysni
 * amalga oshiradi; hozircha faqat `LogSmsSender` (staging/test) bor.
 */
export interface SmsSender {
  /** Loglar va hisobot uchun: `log`, `eskiz`. */
  readonly name: string;
  /** Muvaffaqiyatli bo'lsa — provayder xabar ID'si. Vaqtinchalik xato — oddiy `Error` (qayta urinish). */
  send(phone: string, text: string): Promise<{ providerId: string }>;
}

/** Qayta urinib foyda yo'q xato (noto'g'ri raqam, rad etilgan matn): navbat qayta urinmaydi. */
export class SmsRejectedError extends Error {
  override readonly name = 'SmsRejectedError';
}

/** `SMS_PROVIDER=off` bo'lsa `null` — SMS kanali o'chiq, hamma narsa avvalgidek (faqat Telegram). */
export const SMS_SENDER = Symbol('SMS_SENDER');

/** Navbatdagi job ma'lumoti. */
export interface SmsJob {
  notificationId: string;
  phone: string;
  text: string;
}

/** Telefonni logda yashirish: `+998•••••67`. */
export const maskPhone = (phone: string): string =>
  phone.length > 6 ? `${phone.slice(0, 4)}•••••${phone.slice(-2)}` : '•••';
