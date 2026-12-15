/** «Bugun» — kutayotgan ishlar ro'yxati (T-220): har biri — gap, izoh va to'g'ridan-to'g'ri havola. */
export const todoMessages = {
  todo: {
    title: 'Kutayotgan ishlar',
    allDone: 'Hammasi joyida',
    allDoneHint: 'Hozircha kutayotgan ish yoʻq. Yangi ish chiqsa, shu yerda koʻrinadi.',
    unmarked: '{group} · {time} darsi: davomat olinmagan',
    unmarkedHint: '{teacher} · {room}. Bosing — darhol belgilaysiz.',
    queue: '{n} ta toʻlov cheki tasdiq kutmoqda',
    queueHint: 'Pul kartaga tushganini tekshirib tasdiqlang.',
    approvals: '{n} ta soʻrov qaroringizni kutmoqda',
    approvalsHint: 'Chegirma, qaytarish va boshqa soʻrovlar.',
    absent: 'Bugun {n} kishi sababsiz kelmadi',
    absentHint: 'Ota-onalarga xabar ketgan. Roʻyxatni koʻrish uchun bosing.',
    numbers: 'Koʻrsatkichlar',
    /** «Qabul» bloki (Sanjar, 2026-12-15): yangi lidlar soni. */
    intakeNew: '{n} ta yangi',
  },
} as const;
