/** MS-13: direktor va administratorning «Davomat» sahifasi (T-567). */
export const staffDayMessages = {
  staffDay: {
    title: 'Davomat',
    today: 'Bugun, {day}',
    /** Sana ustiga bosilsa — kalendar. */
    pick: 'kunni tanlash',
    calendar: 'Kunni tanlash',
    month: 'Oylik',
    taken: 'darsda olindi',
    noLessons: 'bu kuni dars yoʻq',
    /** Vaqti tugagan, davomati olinmagan. */
    ended: '{n} tasi tugagan',
    missed: '{n} tasi belgilanmagan',
    monthPct: 'shu oy davomati',
    students: '{n} kishi',
    old: 'Belgilanmay qolgan',
    oldAll: 'Hammasi ({n})',
    absentToday: 'Bugun kelmaganlar',
    absentOn: '{day} kelmaganlar',
    absentCount: '{n} kelmadi',
    lateCount: '{n} kechikdi',
    excusedCount: '{n} sababli',
    unknown: 'Hali maʼlum emas',
    unknownHint: 'Davomat olingach shu yerda chiqadi',
    allCame: 'Hamma keldi',
    allCameSoFar: 'Davomati olingan darslarda',
    held: 'dars bor kun',
  },
} as const;
