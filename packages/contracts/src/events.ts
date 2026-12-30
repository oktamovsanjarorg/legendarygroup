/**
 * Domen event'lari (03 §4, transactional outbox). Nom — `PascalCase` o'tgan zamon
 * (`PaymentConfirmed`), payload — faqat ID'lar va zarur qiymatlar (12-ai-playbook.md §5).
 * Yangi event turi shu yerga qo'shiladi: `EVENT_TYPES` + `EventPayloads`.
 */
export const EVENT_TYPES = [
  // T-005: infratuzilma tekshiruvi (smoke) uchun.
  'SystemHeartbeat',
  // T-006: "Telegram orqali kirish" — bot xodimga tasdiq tugmasini yuboradi (T-010/T-109).
  'StaffTelegramLoginRequested',
  // T-006: refresh token qayta ishlatildi (o'g'irlik belgisi) — xodimga ogohlantirish.
  'StaffSessionReuseDetected',
  // T-010: foydalanuvchi botni bloklagan (403) — T-109 bildirishnomani `blocked` qiladi, Admin ko'radi.
  'TelegramChatBlocked',
  // T-109: bildirishnoma xabari barcha urinishlardan keyin yuborilmadi — `failed`, W-22 ko'rsatadi.
  'TelegramSendFailed',
  // T-302: Test natijalari e'lon qilindi — ota-onaga xabar (T-109/T-302).
  'TestResultsPublished',
  // T-272: onlayn test ochildi — o'quvchilarga «Test ochildi» (bot xabari T-276).
  'OnlineTestOpened',
  // T-277 (BR-46): kalit oʻzgardi — topshirilgan urinishlar qayta baholanadi.
  'OnlineTestKeyChanged',
  // T-541 (BR-53): urinish yopildi — topshirgandagi Rasch bali saqlanadi.
  'OnlineTestAttemptClosed',
  // T-113: Davomat belgilandi — BR-31 3 daqiqalik tuzatish oynasidan keyin ota-onaga xabar.
  'AttendanceMarked',
  // T-556 (BR-31b): ustoz ota-onaga izoh yozdi — davomat bilan bir oynadan keyin botga boradi.
  'TeacherCommentAdded',
  // T-119: Director tasdiqlash so'rovi bo'yicha qaror qildi — so'rovchiga xabar.
  'ApprovalDecided',
  // Q-95: guruhga yozildi — billing joriy oy qatorini darhol yozadi (BR-3, BR-6).
  'EnrollmentCreated',
  // T-241: guruhdan chiqdi/tugatdi — billing chiqqan oydan keyingi toʻlanmagan hisobni bekor qiladi (BR-4).
  'EnrollmentEnded',
  // T-138: murojaatga xabar yozildi — xodim javobi ota-onaga, ota-ona xabari xodimlarga.
  'TicketMessageCreated',
  // T-135: nomaʼlum raqam soʻrov qoldirdi / soʻrov tasdiqlandi.
  'GuardianLinkRequested',
  'GuardianLinkApproved',
  // BR-13: ota-ona chek yubordi — tekshiruvchi xodimga xabar.
  'PaymentSubmissionCreated',
  // T-139: eʼlon yozildi — qabul qiluvchilarga navbat orqali.
  'AnnouncementCreated',
  // T-133: saytdan ariza — xodimlarga bot xabari.
  'LeadSubmitted',
  // T-149 (Q-102): guruh yakunlandi → a'zoliklar yopiladi; davom etdi → joriy oy hisobi.
  'GroupFinished',
  'GroupResumed',
  // T-554: asosiy ustoz biriktirildi — kodi yoʻq oʻquvchilarga titul kodi beriladi.
  'GroupMainTeacherAssigned',
] as const;

export type EventType = (typeof EVENT_TYPES)[number];

export interface EventPayloads {
  SystemHeartbeat: { at: string };
  StaffTelegramLoginRequested: { challengeId: string; userId: string; expiresAt: string };
  StaffSessionReuseDetected: { userId: string; familyId: string };
  TelegramChatBlocked: { chatId: string; description: string };
  TelegramSendFailed: { notificationId: string; error: string };
  TestResultsPublished: { testId: string; groupId: string | null; title: string };
  OnlineTestOpened: {
    testId: string;
    groupId: string | null;
    title: string;
    closesAt: string | null;
  };
  OnlineTestKeyChanged: { testId: string; keyVersion: number };
  OnlineTestAttemptClosed: { testId: string };
  EnrollmentCreated: { enrollmentId: string; studentId: string };
  EnrollmentEnded: { enrollmentId: string; studentId: string };
  TicketMessageCreated: { ticketId: string; messageId: string };
  GroupFinished: { groupId: string; date: string };
  GroupResumed: { groupId: string; date: string };
  GroupMainTeacherAssigned: { groupId: string; teacherId: string };
  LeadSubmitted: { leadId: string };
  AnnouncementCreated: { announcementId: string };
  PaymentSubmissionCreated: { submissionId: string };
  GuardianLinkRequested: { requestId: string };
  GuardianLinkApproved: { requestId: string; userId: string };
  ApprovalDecided: {
    requestId: string;
    requestedBy: string;
    type: string;
    decision: 'approved' | 'rejected';
    note: string | null;
  };
  AttendanceMarked: {
    lessonId: string;
    studentId: string;
    status: string;
    lateMinutes: number | null;
    previousStatus: string | null;
    markedAt: string;
  };
  TeacherCommentAdded: { commentId: string };
}

/** Navbatdagi job ma'lumoti — outbox qatoridan. */
export interface EventEnvelope<T extends EventType = EventType> {
  eventId: string;
  type: T;
  payload: EventPayloads[T];
  occurredAt: string;
}
