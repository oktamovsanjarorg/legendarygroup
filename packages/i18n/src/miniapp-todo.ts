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
    oldUnmarked: 'Oldingi kunlardan {n} ta darsda davomat olinmagan',
    oldUnmarkedHint: 'Oxirgi 31 kun. Roʻyxat «Davomat» sahifasining pastida.',
    joins: 'Botga {n} kishi yozildi, qaror kutmoqda',
    joinsHint: 'Kim ekanini aniqlab, bogʻlang yoki guruhga qoʻshing.',
    leads: '{n} ta yangi qiziqqan javob kutmoqda',
    leadsHint: 'Qoʻngʻiroq qilib, bosqichini belgilang.',
    links: '{n} ta ota-ona farzandiga bogʻlanishni kutmoqda',
    linksHint: 'Farzandini tanlab tasdiqlang.',
    absent: 'Bugun {n} kishi sababsiz kelmadi',
    absentHint: 'Ota-onalarga xabar ketgan. Roʻyxatni koʻrish uchun bosing.',
    numbers: 'Koʻrsatkichlar',
    /** «Qabul» bloki (Sanjar, 2026-12-15): yangi lidlar soni. */
    intakeNew: '{n} ta yangi',
  },
} as const;
