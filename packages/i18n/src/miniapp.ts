import { studentGroupMessages } from './miniapp-student-group.js';
import { studentFormMessages } from './miniapp-student-forms.js';
import { studentMoneyMessages } from './miniapp-student-money.js';
import { introMessages } from './miniapp-intro.js';
import { archiveMessages } from './miniapp-archive.js';
import { auditActionMessages } from './miniapp-audit.js';
import { staffHelpMessages } from './miniapp-help.js';
import { onboardingMessages } from './miniapp-onboarding.js';
import { groupPayMessages } from './miniapp-group-pay.js';
import { assistantMessages } from './miniapp-assistant.js';
import { guardianMessages } from './miniapp-guardian.js';
import { staffMessages } from './miniapp-staff.js';
import { debtResetMessages } from './miniapp-debt-reset.js';
import { staffListMessages } from './miniapp-staff-lists.js';
import { staffOrgMessages } from './miniapp-staff-org.js';
import { staffPayrollMessages } from './miniapp-staff-payroll.js';
import { staffPeopleMessages } from './miniapp-staff-people.js';
import { staffReportMessages } from './miniapp-staff-reports.js';
import { staffSettingsMessages } from './miniapp-staff-settings.js';
import { studentListMessages } from './miniapp-student-list.js';
import { staffStudentMessages } from './miniapp-staff-students.js';
import { markMessages } from './miniapp-mark.js';
import { studentCardMessages } from './miniapp-student-card.js';
import { staffWorkMessages } from './miniapp-staff-work.js';
import { staffViewMessages } from './miniapp-staff-view.js';
import { onlineTestMessages } from './miniapp-online-test.js';
import { onlineTestTeacherMessages } from './miniapp-online-test-teacher.js';
import { questionTestMessages } from './miniapp-question-test.js';
import { testExcelAppMessages } from './miniapp-test-excel.js';
import { testsHubMessages } from './miniapp-tests-hub.js';
import { studentMessages } from './miniapp-student.js';
import { teacherMessages } from './miniapp-teacher.js';
import { teacherHomeMessages } from './miniapp-teacher-home.js';
import { debtorMessages } from './miniapp-debtors.js';
import { deskPageMessages } from './miniapp-desk-pages.js';
import { deskTableMessages } from './miniapp-desk-table.js';
import { sideMenuMessages } from './miniapp-side-menu.js';
import { inviteMessages } from './miniapp-invites.js';
import { titulMessages } from './miniapp-titul.js';
import { todoMessages } from './miniapp-todo.js';
import { bottomNavMessages } from './miniapp-bottom-nav.js';
import { webMessages } from './web.js';
import { chatUiMessages } from './miniapp-chat.js';
import { lessonDayMessages } from './miniapp-lesson-days.js';
import { staffDayMessages } from './miniapp-staff-day.js';
import { oralMessages } from './miniapp-oral.js';

/** Telegram Mini App matnlari (C-*, MT-*, MG-*, MS-* — docs/ux/screens.md). */
export const miniappMessages = {
  appTitle: 'Legendary Group',
  /** C-01: `apps/miniapp/index.html`da takrorlanadi (kod kelmasidan ko'rinadi), tengligi testda. */
  splashSlow: 'Internet sekin. Ochilmasa, ilovani yopib, qayta oching.',
  roles: webMessages.roles,
  permissions: webMessages.permissions,
  openInTelegram: {
    title: 'Ilovani Telegram orqali oching',
    hint: 'Bu sahifa faqat Legendary Group boti ichida ishlaydi.',
  },
  chooseRole: {
    title: 'Qaysi rolda kirasiz?',
    hint: 'Tanlovingiz eslab qolinadi. Keyin sozlamalarda almashtirishingiz mumkin.',
  },
  bottomNav: bottomNavMessages,
  receiptSent: 'Chek PDF bot chatiga yuborildi.',
  home: {
    greeting: 'Xush kelibsiz, {name}!',
    intro: 'Boʻlimlar shu yerda, pastki menyuda paydo boʻladi.',
  },
  settings: {
    title: 'Sozlamalar',
    role: 'Faol rol',
    current: 'Joriy',
  },
  tabs: {
    today: 'Bugun',
    /** 40-band: oʻquvchi pastki menyusi. */
    tests: 'Testlar',
    profile: 'Profil',
    attendance: 'Davomat',
    students: 'Oʻquvchilar',
    more: 'Yana',
  },
  ...teacherMessages,
  ...teacherHomeMessages,
  ...chatUiMessages,
  ...debtorMessages,
  ...studentMoneyMessages,
  ...studentFormMessages,
  ...studentGroupMessages,
  ...deskTableMessages,
  ...deskPageMessages,
  ...sideMenuMessages,
  ...todoMessages,
  ...guardianMessages,
  ...staffMessages,
  ...staffWorkMessages,
  ...staffViewMessages,
  ...staffListMessages,
  ...staffOrgMessages,
  ...staffStudentMessages,
  ...studentListMessages,
  ...studentCardMessages,
  ...titulMessages,
  ...inviteMessages,
  ...markMessages,
  ...staffPayrollMessages,
  ...staffPeopleMessages,
  ...staffReportMessages,
  ...staffSettingsMessages,
  ...staffHelpMessages,
  ...archiveMessages,
  ...debtResetMessages,
  ...onboardingMessages,
  ...groupPayMessages,
  ...assistantMessages,
  ...auditActionMessages,
  ...studentMessages,
  ...onlineTestMessages,
  ...testsHubMessages,
  ...testExcelAppMessages,
  ...onlineTestTeacherMessages,
  ...questionTestMessages,
  ...introMessages,
  ...oralMessages,
  ...lessonDayMessages,
  ...staffDayMessages,
  feedback: {
    title: 'Taklif yoki xato haqida',
    hint: 'Nima yaxshi ishlamayapti yoki nimani yaxshilash kerak? Biz har bir xabarni oʻqiymiz.',
    placeholder: 'Masalan: davomatni saqlashda tugma ishlamadi.',
    screenshot: 'Ekran rasmini qoʻshish',
    context: 'Avtomatik qoʻshiladi: ekran, rol, ilova versiyasi.',
    send: 'Yuborish',
    sent: 'Rahmat! Xabaringiz qabul qilindi.',
  },
  states: {
    loading: 'Yuklanmoqda…',
    retry: 'Qayta urinish',
    details: 'Batafsil',
    offline: 'Internet yoʻq',
    refreshing: 'Yangilanmoqda',
    refreshOffline: 'Internet yoʻq. Maʼlumot yangilanmadi.',
    refreshFailed: 'Yangilab boʻlmadi. Birozdan keyin urinib koʻring.',
    refreshSlow: 'Internet sekin. Maʼlumot hali kelmadi.',
    forbiddenTitle: 'Bu sahifa siz uchun emas',
    forbiddenAction: 'Bosh sahifaga',
  },
} as const;
