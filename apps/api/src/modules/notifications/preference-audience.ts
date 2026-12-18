import {
  type NotificationType,
  type RoleCode,
  STAFF_NOTIFICATION_TYPES,
  STUDENT_NOTIFICATION_TYPES,
} from '@lg/contracts';

const STAFF_ONLY: ReadonlySet<NotificationType> = new Set(STAFF_NOTIFICATION_TYPES);
const STUDENT: ReadonlySet<NotificationType> = new Set(STUDENT_NOTIFICATION_TYPES);

/**
 * Sozlamalar roʻyxatida qaysi tur koʻrinadi: ota-onaga xodim turlari yoʻq; oʻquvchiga (T-265) —
 * faqat oʻziga boradiganlar. Xodim — hammasi.
 */
export function shownFor(type: NotificationType, role?: RoleCode): boolean {
  if (role === 'student') return STUDENT.has(type);
  if (role === 'guardian') return !STAFF_ONLY.has(type);
  return true;
}
