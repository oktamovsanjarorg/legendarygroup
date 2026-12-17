/** Mini App — Oʻquvchi paneli (M-STU-*, docs/ux/screens.md). */
export const studentMessages = {
  studentPanel: {
    todayTitle: 'Bugun',
    noLessonsToday: 'Bugun darsingiz yoʻq',
    noLessonsTodayHint: 'Dam oling yoki dars jadvalingizni koʻring.',
    todayLessons: 'Bugungi darslar',
    weekTitle: 'Bu hafta',
    weekLessons: '{n} ta dars',
    weekLeft: '{n} tasi qoldi',
    fullSchedule: 'Haftani koʻrish',
    /** T-263: «Bugun» tepasida ochiq testlar va oxirgi natija. */
    openTests: 'Ochiq testlar',
    leftDays: '{n} kun qoldi',
    leftHours: '{h} soat {m} daqiqa qoldi',
    leftMinutes: '{n} daqiqa qoldi',
    lastResult: 'Oxirgi natija',
    lastResultHint: '{done} / {total} toʻgʻri',
    scheduleTitle: 'Dars jadvali',
    noSchedule: 'Dars jadvali mavjud emas',
    noScheduleHint: 'Siz hali biron guruhga qoʻshilmagansiz.',
    resultsTitle: 'Natijalarim',
    tileRank: 'Guruhda oʻrnim',
    rankShort: '{rank} / {total}',
    tileAttendance: 'Davomat',
    tileHomework: 'Uy vazifasi (oʻrtacha)',
    tileTests: 'Testlar (oʻrtacha)',
    noResults: 'Natijalar hali mavjud emas',
    noResultsHint: 'Testlar va baholar oʻtkazilgach, shu yerda koʻrinadi.',
    profileTitle: 'Profil',
    groupsTitle: 'Mening guruhlarim',
    noGroups: 'Hozircha guruhlar yoʻq',
    centerName: 'Legendary Group oʻquv markazi',
    teacher: 'Oʻqituvchi',
    room: 'Xona',
    attendanceStats: 'Oylik davomat',
    rankInGroup: 'Guruhdagi oʻrningiz: {rank}-oʻrin',
    averageScore: 'Oʻrtacha koʻrsatkich',
    rankOf: '{total} nafar oʻquvchi orasida',
    scoreOf: '{score} / {max} ball',
    testFallback: 'Test',
    settingsHint: 'Til va ilova koʻrinishi',
    notLinked: 'Oʻquvchi profili topilmadi',
    notLinkedHint: 'Telegram akkauntingiz oʻquvchiga bogʻlanmagan. Admindan yangi kod soʻrang.',
  },
  /** T-222: ota-onani havola bilan taklif qilish (oʻquvchi profili va xodim kartochkasi). */
  guardianInvite: {
    title: 'Ota-onani taklif qilish',
    studentSection: 'Ota-onam',
    studentHint:
      'Havolani ota-onangizga Telegramda yuboring — ular raqamini ulashib, davomat va baholaringizni koʻradi.',
    staffHint:
      'Havolani ota-onaga Telegram orqali yuboring: raqamini ulashib, darhol ulanadi. Oʻquvchining Telegrami shart emas. 7 kun amal qiladi, bir marta.',
    shareText:
      'Legendary Group ilovasiga ulaning — davomat, baholar va toʻlovlar bir joyda. Telefon raqamingizni ulashing, boʻldi.',
    link: 'Taklif havolasi (7 kun, bir martalik)',
    copy: 'Nusxa olish',
    copied: 'Nusxa olindi',
  },
  /** 38-band (Sanjar, majburiy): oʻquvchi — ota-onasi botga ulanmaguncha. */
  parentGate: {
    title: 'Ota-onangizni ulang',
    hint: 'Davomat, baho va ustoz izohlari ota-onangizga Telegram orqali boradi. Ilovadan foydalanish uchun avval ota-onangizni ulang.',
    steps:
      '1. «Ota-onani taklif qilish»ni bosing va havolani ota-onangizga yuboring.\n2. Ota-onangiz havolani ochib, telefon raqamini ulashadi.\n3. Shu yerga qaytib «Tekshirish»ni bosing.',
    check: 'Tekshirish',
    notYet: 'Hali ulanmagan. Ota-onangiz havolani ochib, raqamini ulashishi kerak.',
  },
} as const;
