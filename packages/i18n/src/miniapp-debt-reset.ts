/** MS-36 Hisobni noldan boshlash (T-194, BR-38) — faqat Director. */
export const debtResetMessages = {
  debtReset: {
    title: 'Hisobni noldan boshlash',
    subtitle: 'Tanlangan oygacha barcha qarzlar hisobdan chiqariladi',
    through: 'Qaysi oygacha (shu oy ham)',
    explain:
      'Qarzlar oʻchirilmaydi — kechirilgani tarixda qoladi. Toʻlovlar, avans va keyingi oylar oʻzgarmaydi. Kassa, daromad va ustoz oyligiga taʼsir qilmaydi.',
    total: 'Jami hisobdan chiqariladi',
    students: 'Oʻquvchilar',
    studentCount: '{n} ta oʻquvchi',
    byPeriod: 'Oylar boʻyicha',
    byStudent: 'Oʻquvchilar boʻyicha',
    reason: 'Sabab',
    reasonPlaceholder: 'Masalan: tizimga oʻtish — hisobni noldan boshlaymiz',
    reasonHint: 'Kamida 3 ta belgi. Auditda saqlanadi.',
    submit: 'Qarzlarni hisobdan chiqarish',
    confirmTitle: 'Qarzlar hisobdan chiqarilsinmi?',
    confirmText:
      '{n} ta oʻquvchining jami {amount} qarzi kechiriladi. Bu amalni qaytarib boʻlmaydi.',
    confirm: 'Ha, hisobdan chiqarish',
    cancel: 'Bekor qilish',
    done: '{n} ta oʻquvchining {amount} qarzi hisobdan chiqarildi.',
    empty: 'Bu oygacha qarz yoʻq',
    emptyHint: 'Boshqa oyni tanlang yoki hammasi allaqachon hisobdan chiqarilgan.',
  },
} as const;
