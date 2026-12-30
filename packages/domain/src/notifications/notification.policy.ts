import type { NotificationType } from '@lg/contracts';
import { billingReminderBody } from './billing-reminder.js';

type TemplateRenderer = (payload: Record<string, unknown>) => { title: string; body: string };

/** Ustoz izohi (ota-onaga ko'rinadigan) — davomat xabari ostida (Sanjar, 2026-12-15). */
const withComment = (body: string, p: Record<string, unknown>) =>
  typeof p.comment === 'string' && p.comment.trim()
    ? `${body}\nUstoz izohi: ${p.comment.trim()}`
    : body;

/**
 * Dars kuni: `when` — «bugun», «kecha», «24-dekabr kuni» (API tayyorlaydi). `when`siz — eski
 * yozuvlar (qayta yuborilsa): oʻtgan kun (BR-30, `past`) — «20.12.2026 kuni».
 */
const lessonDay = (p: Record<string, unknown>): string => {
  if (typeof p.when === 'string') return p.when;
  const date = typeof p.date === 'string' ? p.date.split('-').reverse().join('.') : '';
  if (p.past) return `${date} kuni`;
  return date ? `bugun (${date})` : 'bugun';
};

/** «bugun 9-A darsiga» — hamma davomat xabarida bir xil. */
const toLesson = (p: Record<string, unknown>): string =>
  `${lessonDay(p)} ${p.groupName ?? 'guruh'} darsiga`;

/** BR-31a: `self` — oʻquvchining oʻziga («Siz …»). */
function absentLine(p: Record<string, unknown>): string {
  const line =
    p.self === true
      ? `Siz ${toLesson(p)} kelmadingiz.`
      : `${p.studentName ?? 'Oʻquvchi'} ${toLesson(p)} kelmadi.`;
  return line + absentQuestion(p);
}

/** `ask`: `first` — birinchi soʻrov, `again` — ertasi kungi yagona takror; yoʻq — savolsiz xabar. */
function absentQuestion(p: Record<string, unknown>): string {
  if (p.ask !== 'first' && p.ask !== 'again') return '';
  const question = p.self === true ? 'Nega?' : 'Nega kelmadi?';
  return p.ask === 'again' ? ` Sababi hali aytilmagan. ${question}` : ` ${question}`;
}

/** BR-31: xato xabar tuzatildi. Dars tugagach ham ketadi — shuning uchun «qatnashmoqda» emas. */
function correction(p: Record<string, unknown>): string {
  const self = p.self === true;
  const who = self ? 'siz' : String(p.studentName ?? 'farzandingiz');
  const late =
    typeof p.lateMinutes === 'number' && p.lateMinutes > 0
      ? ` ${p.lateMinutes} daqiqa kechikib`
      : '';
  return `Uzr, xatolik yuz bergan: ${who} ${toLesson(p)}${late} ${self ? 'kelgansiz' : 'kelgan'}.`;
}

/** Maʼlumot yoʻq (`null`, «—») yoki oʻrtacha 0 — ota-onaga qator chiqmaydi. */
const hasValue = (v: unknown): boolean =>
  v !== undefined && v !== null && v !== '' && v !== '—' && v !== 0;

const line = (label: string, v: unknown): string | null =>
  hasValue(v) ? `${label}:${String(v).startsWith('\n') ? '' : ' '}${String(v)}` : null;

/** Oʻrtacha: ilovadagidek vergul bilan («97,5»). */
const average = (label: string, v: unknown): string | null =>
  line(label, hasValue(v) ? String(v).replace('.', ',') : null);

/** Boʻsh qatorsiz. Havola yoʻq: xabar ostidagi tugma xuddi shu hisobotni ochadi. */
const reportBody = (lines: readonly (string | null)[]): string => lines.filter(Boolean).join('\n');

/** Uy vazifasi, faollik va savol-javob — ikkala xulosada bir xil. */
const markLines = (p: Record<string, unknown>) => [
  average('⭐️ Uy vazifasi (oʻrtacha)', p.averageGrade),
  average('🙋 Faollik (oʻrtacha)', p.activityGrade),
  line('🗣 Savol-javob', p.oral),
];

const weeklyReportBody = (p: Record<string, unknown>): string =>
  reportBody([
    p.totalLessons ? `📅 Davomat: ${p.attendedLessons ?? 0}/${String(p.totalLessons)} dars` : null,
    ...markLines(p),
    line('💳 Toʻlov holati', p.paymentStatus),
    line('📝 Ustoz izohi', p.comments),
  ]);

const monthlyReportBody = (p: Record<string, unknown>): string =>
  reportBody([
    line('📊 Davomat', p.attendance),
    ...markLines(p),
    line('📝 Test natijalari', p.testScore),
    line('📝 Ustoz izohi', p.comments),
  ]);

const TEMPLATE_RENDERERS: Record<NotificationType, TemplateRenderer> = {
  attendance_absent: (p) => ({
    title: p.self === true ? 'Davomat: Darsga kelmadingiz' : 'Davomat: Darsga kelmadi',
    body: withComment(absentLine(p), p),
  }),
  attendance_late: (p) => ({
    title: 'Davomat: Darsga kechikish',
    body: withComment(
      `${p.studentName ?? 'Oʻquvchi'} ${toLesson(p)}${typeof p.minutes === 'number' ? ` ${p.minutes} daqiqa` : ''} kechikib keldi.`,
      p,
    ),
  }),
  attendance_correction: (p) => ({ title: 'Davomat tuzatildi', body: correction(p) }),
  billing_invoice_created: (p) => ({
    title: 'Toʻlov hisob-fakturasi',
    body: `${p.studentName ?? 'Oʻquvchi'} uchun ${p.period ?? ''} davri toʻlovi yaratildi: ${p.amount ?? ''} soʻm. Muddat: ${p.dueDate ?? ''}.`,
  }),
  // Chek/bekor xabarining tayyor matni (`@lg/i18n`, API) — sarlavhasiz.
  billing_payment_confirmed: (p) =>
    typeof p.text === 'string'
      ? { title: '', body: p.text }
      : {
          title: 'Toʻlov tasdiqlandi',
          body: `${p.studentName ?? 'Oʻquvchi'} uchun ${p.amount ?? ''} soʻm toʻlov muvaffaqiyatli qabul qilindi. Rahmat!`,
        },
  billing_reminder: (p) => ({ title: 'Toʻlov eslatmasi', body: billingReminderBody(p) }),
  // BR-31b: kunlik baho uchun alohida xabar yoʻq — tur ustoz izohini olib boradi.
  grade_recorded: (p) => ({
    title: 'Ustoz izohi',
    body: `${p.studentName ?? 'Farzandingiz'}, ${p.when ?? 'bugun'} ${p.groupName ?? 'guruh'} darsi:\n${String(p.comment ?? '')}`,
  }),
  test_results_published: (p) => ({
    title: 'Test natijasi',
    body: `${p.studentName ?? 'Oʻquvchi'} qatnashgan «${p.testTitle ?? ''}» testi natijalari eʼlon qilindi: ${p.score ?? ''} ball.`,
  }),
  weekly_parent_report: (p) => ({
    title: `Haftalik xulosa: ${p.studentName ?? 'Farzandingiz'}`,
    body: weeklyReportBody(p),
  }),
  // Q-42: ota-onaga guruhdagi oʻrni (reyting) koʻrsatilmaydi — payload'da kelsa ham.
  monthly_parent_report: (p) => ({
    title: `${p.month ? `${String(p.month)} oyi hisoboti` : 'Oylik hisobot'}: ${p.studentName ?? 'Farzandingiz'}`,
    body: monthlyReportBody(p),
  }),
  announcement: (p) => ({
    title: String(p.title ?? 'Markaz eʼloni'),
    body: String(p.message ?? p.body ?? ''),
  }),
  approval_decided: (p) => ({
    title: p.decision === 'approved' ? 'Soʻrovingiz tasdiqlandi' : 'Soʻrovingiz rad etildi',
    body: `${String(p.typeLabel ?? 'Soʻrov')}${p.note ? `\nIzoh: ${String(p.note)}` : ''}`,
  }),
  link_approved: () => ({
    title: 'Profilingiz bogʻlandi',
    body: 'Farzandingizning davomati, baholari va toʻlovlari endi ilovada koʻrinadi.',
  }),
  ticket_reply: (p) => ({
    title: `Murojaatingizga javob: ${String(p.subject ?? '')}`,
    body: String(p.text ?? ''),
  }),
  report_file: (p) => ({ title: String(p.title ?? ''), body: String(p.body ?? '') }),
  staff_task: (p) => ({ title: String(p.title ?? ''), body: String(p.body ?? '') }),
  // ADR 0012: matnni API (`@lg/i18n` `chat`) tayyorlaydi.
  chat_message: (p) => ({ title: String(p.title ?? ''), body: String(p.body ?? '') }),
  chat_reply: (p) => ({ title: String(p.title ?? ''), body: String(p.body ?? '') }),
  // T-276: muddat API'da Toshkent vaqtida tayyorlanadi («13-dekabr, 18:00»).
  online_test_opened: (p) => ({
    title: `Yangi test: ${String(p.testTitle ?? '')}`,
    body: `${p.deadline ? `Topshirish muddati: ${String(p.deadline)}.` : 'Muddat cheklanmagan.'}${p.timeLimitMin ? ` Vaqt: ${String(p.timeLimitMin)} daqiqa.` : ''}\nIlovada «Testlar» boʻlimidan boshlang.`,
  }),
  online_test_reminder: (p) => ({
    title: `Eslatma: ${String(p.testTitle ?? '')}`,
    body: `Test ${String(p.deadline ?? '')} da yopiladi, siz hali topshirmadingiz. Ulgurib qoling!`,
  }),
  test_result_changed: (p) => ({
    title: `Natija tuzatildi: ${String(p.testTitle ?? '')}`,
    body: `Ustoz test kalitidagi xatoni tuzatdi, natijalar qayta hisoblandi. ${String(p.studentName ?? 'Oʻquvchi')}: ${String(p.before ?? '')} → ${String(p.after ?? '')} ball.`,
  }),
  parent_invite: () => ({
    title: '',
    body: '👨‍👩‍👧 Endi ota-onangizni ulang. Davomatingiz va baholaringizni ular ham koʻradi.',
  }),
  student_accepted: (p) => ({
    title: 'Ustoz sizni qabul qildi ✅',
    body: `${p.groupName ? `Guruh: ${String(p.groupName)}\n\n` : ''}Darslar, davomat va natijalaringiz ilovada.`,
  }),
};

/**
 * Bildirishnoma shablonini o'zbek tilida render qiladi (i18n).
 */
export function renderNotificationTemplate(
  type: NotificationType,
  payload: Record<string, unknown>,
): { title: string; body: string } {
  const renderer = TEMPLATE_RENDERERS[type] ?? TEMPLATE_RENDERERS.announcement;
  return renderer(payload);
}

const escapeHtml = (s: string): string =>
  s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

/**
 * Telegram `sendMessage` matni. HTML + escape: avvalgi `Markdown` da ism, e'lon yoki havoladagi juftsiz
 * `_`/`*`/`[` xabarni butunlay rad ettirardi ("can't parse entities").
 */
export function telegramMessage(rendered: { title: string; body: string }): {
  text: string;
  parse_mode: 'HTML';
} {
  const body = escapeHtml(rendered.body);
  const text = rendered.title ? `<b>${escapeHtml(rendered.title)}</b>\n\n${body}` : body;
  return { text, parse_mode: 'HTML' };
}
