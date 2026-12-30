import type { NotificationType } from '@lg/contracts';

type TemplateRenderer = (payload: Record<string, unknown>) => { title: string; body: string };

/** Ustoz izohi (ota-onaga ko'rinadigan) — davomat xabari ostida (Sanjar, 2026-12-15). */
const withComment = (body: string, p: Record<string, unknown>) =>
  typeof p.comment === 'string' && p.comment.trim()
    ? `${body}\nUstoz izohi: ${p.comment.trim()}`
    : body;

/** Oʻtgan kun davomati (BR-30, `past`) — «20.12.2026 kuni», shu kunniki — «bugun (…)». */
const lessonDay = (p: Record<string, unknown>): string => {
  const date = typeof p.date === 'string' ? p.date : '';
  return p.past ? `${date.split('-').reverse().join('.')} kuni` : `bugun (${date})`;
};

/**
 * BR-31a: `self` — oʻquvchining oʻziga («Siz …»); `when` — «bugun», «kecha» yoki sana (API
 * tayyorlaydi). `when`siz (eski yozuvlar) — `lessonDay`.
 */
function absentLine(p: Record<string, unknown>): string {
  const when = p.when ?? lessonDay(p);
  const lesson = `${when} ${p.groupName ?? 'Guruh'} darsiga`;
  const line =
    p.self === true
      ? `Siz ${lesson} kelmadingiz.`
      : `${p.studentName ?? 'Oʻquvchi'} ${lesson} kelmadi.`;
  return line + absentQuestion(p);
}

/** `ask`: `first` — birinchi soʻrov, `again` — ertasi kungi yagona takror; yoʻq — savolsiz xabar. */
function absentQuestion(p: Record<string, unknown>): string {
  if (p.ask !== 'first' && p.ask !== 'again') return '';
  const question = p.self === true ? 'Nega?' : 'Nega kelmadi?';
  return p.ask === 'again' ? ` Sababi hali aytilmagan. ${question}` : ` ${question}`;
}

/** BR-31: xato xabar tuzatildi; `past` — oʻtgan kun darsi (BR-30), sanasi bilan. */
function correction(p: Record<string, unknown>): { title: string; body: string } {
  const late = typeof p.lateMinutes === 'number';
  const day = p.past ? `${lessonDay(p)} ` : '';
  if (p.self === true)
    return {
      title: 'Davomat tuzatildi',
      body: late
        ? `Uzr, xatolik yuz bergan: siz ${day}darsga ${p.lateMinutes} daqiqa kechikib kelgansiz.`
        : `Uzr, xatolik yuz bergan: siz ${day}darsda qatnashgansiz.`,
    };
  const name = p.studentName ?? 'Farzandingiz';
  return late
    ? {
        title: 'Davomat: Farzandingiz darsda (kechikib keldi)',
        body: `Uzr, xatolik yuz bergan: ${name} ${day}darsga kelgan, ${p.lateMinutes} daqiqa kechikib keldi.`,
      }
    : {
        title: `Davomat: Farzandingiz darsda${p.past ? ' boʻlgan' : ''}`,
        body: `Uzr, xatolik yuz bergan: ${name} ${p.past ? `${day}darsda qatnashgan` : 'bugun darsda qatnashmoqda'}.`,
      };
}

/** Maʼlumot yoʻq (`null`, «—») yoki oʻrtacha 0 — ota-onaga qator chiqmaydi. */
const hasValue = (v: unknown): boolean =>
  v !== undefined && v !== null && v !== '' && v !== '—' && v !== 0;

const line = (label: string, v: unknown): string | null =>
  hasValue(v) ? `${label}: ${String(v)}` : null;

/** Qatorlar boʻsh qolmasdan yigʻiladi; havola — bitta boʻsh qatordan keyin. */
function reportBody(lines: readonly (string | null)[], url: unknown): string {
  const text = lines.filter(Boolean).join('\n');
  const link = url ? `Batafsil: ${String(url)}` : '';
  return [text, link].filter(Boolean).join('\n\n');
}

/** Uy vazifasi, faollik va savol-javob — ikkala xulosada bir xil. */
const markLines = (p: Record<string, unknown>) => [
  line('⭐️ Uy vazifasi (oʻrtacha)', p.averageGrade),
  line('🙋 Faollik (oʻrtacha)', p.activityGrade),
  line('🗣 Savol-javob', p.oral),
];

function weeklyReportBody(p: Record<string, unknown>): string {
  return reportBody(
    [
      p.totalLessons
        ? `📅 Davomat: ${p.attendedLessons ?? 0}/${String(p.totalLessons)} dars`
        : null,
      ...markLines(p),
      `💳 Toʻlov holati: ${p.paymentStatus ?? 'Toʻlangan'}`,
      line('📝 Ustoz izohi', p.comments),
    ],
    p.miniAppUrl,
  );
}

function monthlyReportBody(p: Record<string, unknown>): string {
  return reportBody(
    [line('📊 Davomat', p.attendance), ...markLines(p), line('📝 Test natijalari', p.testScore)],
    p.miniAppUrl,
  );
}

const TEMPLATE_RENDERERS: Record<NotificationType, TemplateRenderer> = {
  attendance_absent: (p) => ({
    title: 'Davomat: Darsga kelmadi',
    body: withComment(absentLine(p), p),
  }),
  attendance_late: (p) => ({
    title: 'Davomat: Darsga kechikish',
    body: withComment(
      `${p.studentName ?? 'Oʻquvchi'} ${p.past ? `${lessonDay(p)} ` : ''}${p.groupName ?? 'Guruh'} guruh darsiga ${p.minutes ?? 15} daqiqa kechikib keldi.`,
      p,
    ),
  }),
  attendance_correction: (p) => correction(p),
  billing_invoice_created: (p) => ({
    title: 'Toʻlov hisob-fakturasi',
    body: `${p.studentName ?? 'Oʻquvchi'} uchun ${p.period ?? ''} davri toʻlovi yaratildi: ${p.amount ?? ''} soʻm. Muddat: ${p.dueDate ?? ''}.`,
  }),
  billing_payment_confirmed: (p) => ({
    title: 'Toʻlov tasdiqlandi',
    body: `${p.studentName ?? 'Oʻquvchi'} uchun ${p.amount ?? ''} soʻm toʻlov muvaffaqiyatli qabul qilindi. Rahmat!`,
  }),
  billing_reminder: (p) => ({
    title: 'Toʻlov eslatmasi',
    body: `Hurmatli ota-ona! ${p.studentName ?? 'Oʻquvchi'} boʻyicha toʻlanmagan summa: ${p.amount ?? ''}${p.dueDate ? `, muddat: ${p.dueDate}` : ''}.`,
  }),
  // BR-31b: kunlik baho uchun alohida xabar yoʻq — tur ustoz izohini olib boradi.
  grade_recorded: (p) => ({
    title: 'Ustoz izohi',
    body: `${p.studentName ?? 'Farzandingiz'}, ${p.when ?? 'bugun'} ${p.groupName ?? 'guruh'} darsi:\n${String(p.comment ?? '')}`,
  }),
  test_results_published: (p) => ({
    title: 'Test natijasi',
    body: `${p.studentName ?? 'Oʻquvchi'} qatnashgan "${p.testTitle ?? ''}" testi natijalari eʼlon qilindi: ${p.score ?? ''} ball.`,
  }),
  weekly_parent_report: (p) => ({
    title: `Haftalik xulosa: ${p.studentName ?? 'Farzandingiz'}`,
    body: weeklyReportBody(p),
  }),
  // Q-42: ota-onaga guruhdagi oʻrni (reyting) koʻrsatilmaydi — payload'da kelsa ham.
  monthly_parent_report: (p) => ({
    title: `Oylik hisobot: ${p.studentName ?? 'Farzandingiz'}`,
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
  student_accepted: (p) => ({
    title: 'Ustoz sizni qabul qildi ✅',
    body: `${p.groupName ? `Guruh: ${String(p.groupName)}\n\n` : ''}Darslar, davomat va natijalaringiz ilovada. Endi ota-onangizni ham ulang — ular davomat va toʻlovlarni koʻradi.`,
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
