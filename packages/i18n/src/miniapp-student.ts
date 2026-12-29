/** Mini App — Oʻquvchi paneli (M-STU-*, docs/ux/screens.md). */
export const studentMessages = {
  /** T-564: oʻquvchi va ota-ona koʻradigan darslar — bosh sahifa va jadval. */
  familyLessons: {
    next: 'Keyingi dars',
    now: 'Dars ketyapti',
    nowTag: 'Hozir',
    ended: 'Dars tugadi',
    today: 'bugun',
    tomorrow: 'ertaga',
    inDays: '{n} kundan keyin',
    todayTitle: 'Bugun',
    emptyDay: 'Bu kuni dars yoʻq',
    upcoming: 'Keyingi darslar',
    scheduleTitle: 'Dars jadvali',
    thisWeek: 'Bu hafta {n} ta dars',
    week: '{n} ta dars',
    left: '{n} tasi qoldi',
    emptyWeek: 'Bu hafta dars yoʻq',
  },
  studentPanel: {
    greeting: 'Salom, {name}',
    actions: { schedule: 'Jadval', absence: 'Kelolmayman', chat: 'Ustozga yozish' },
    noLessonsToday: 'Bugun darsingiz yoʻq',
    /** T-263: «Bugun»dagi ochiq testlar va oxirgi natija. */
    openTests: 'Ochiq testlar',
    leftDays: '{n} kun qoldi',
    leftHours: '{h} soat {m} daqiqa qoldi',
    leftMinutes: '{n} daqiqa qoldi',
    lastResult: 'Oxirgi natija',
    correctOf: '{total} savoldan {done} tasi toʻgʻri',
    testFallback: 'Test',
    /** «Qanday oʻqiyapman» — bosh sahifadagi toʻrtta son. */
    numbersTitle: 'Qanday oʻqiyapman',
    more: 'Batafsil',
    attendance: 'Davomat',
    homework: 'Uy vazifasi bahosi',
    tests: 'Test oʻrtachasi',
    place: '{n}-oʻrin',
    placeOfTile: 'Guruhda, {n} kishidan',
    placeNoneTile: 'Guruhdagi oʻrin',
    resultsTitle: 'Natijalarim',
    placeOf: 'guruhda, {n} kishidan',
    placeNone: 'guruhdagi oʻrin',
    heroAttendance: 'davomat',
    cameOf: '{all} darsdan {came} tasiga keldingiz',
    code: 'LG-{n}',
    groupTitle: 'Guruhim',
    groupsTitle: 'Guruhlarim',
    noGroups: 'Hozircha guruh yoʻq',
    notLinked: 'Oʻquvchi profili topilmadi',
    notLinkedHint: 'Telegram akkauntingiz oʻquvchiga bogʻlanmagan. Admindan yangi kod soʻrang.',
    /** T-265: profildagi ota-onalar. */
    addGuardian: '+ Qoʻshish',
    relations: { father: 'Otam', mother: 'Onam', guardian: 'Vasiyim', other: 'Yaqinim' },
    inBot: 'Botda',
    notInBot: 'Botda yoʻq',
    linkGuardian: 'Ota-onani ulash',
    linkGuardianHint: 'QR koʻrsating yoki havola yuboring',
  },
  /** «Markaz bilan bogʻlanish» qatori va oynasi. */
  centerContact: {
    title: 'Markaz bilan bogʻlanish',
    call: 'Qoʻngʻiroq qilish',
    write: 'Markazga yozish',
    close: 'Yopish',
  },
  /** T-222: ota-onani havola bilan taklif qilish (oʻquvchi profili va xodim kartochkasi). */
  guardianInvite: {
    title: 'Ota-onani taklif qilish',
    studentSection: 'Ota-onam',
    studentHint:
      'Ota-onangiz yoningizda boʻlsa, QR kodni telefonida oʻqitsin. Uzoqda boʻlsa, havolani yuboring. Keyin telefon raqamini ulashsa, boʻldi.',
    staffHint:
      'Havolani ota-onaga Telegram orqali yuboring: raqamini ulashib, darhol ulanadi. Oʻquvchining Telegrami shart emas. 7 kun amal qiladi, bir marta.',
    shareText:
      'Legendary Group ilovasiga ulaning — davomat, baholar va toʻlovlar bir joyda. Telefon raqamingizni ulashing, boʻldi.',
    link: 'Taklif havolasi (7 kun, bir martalik)',
    copy: 'Nusxa olish',
    copied: 'Nusxa olindi',
    qrAlt: 'Taklif havolasining QR kodi',
  },
  /** BR-52: ota-onasi botga ulanmagan oʻquvchi — ilova ochiq, faqat natijalar yopiq. */
  parentGate: {
    title: 'Ota-onangizni ulang',
    barHint: 'Shundan keyin natijalaringiz ochiladi',
    barAction: 'Ulash',
    lockedTitle: 'Natijangizni koʻrish uchun ota-onangizni ulang',
    hint: 'Baholar, reyting va test natijalari ota-onangiz ulanishi bilan ochiladi.',
    steps:
      '1. «Ota-onamni ulash»ni bosing va havolani ota-onangizga yuboring.\n2. Ota-onangiz havolani ochib, telefon raqamini ulashadi.\n3. Shu yerga qaytib «Tekshirish»ni bosing.',
    action: 'Ota-onamni ulash',
    check: 'Tekshirish',
    notYet: 'Hali ulanmagan. Ota-onangiz havolani ochib, raqamini ulashishi kerak.',
  },
} as const;
