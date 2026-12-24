/** MS-36 Hisobni noldan boshlash (T-194, BR-39) — faqat Director. */
export const debtResetMessages = {
  debtReset: {
    title: 'Hisobni noldan boshlash',
    subtitle: 'Tanlangan oygacha barcha qarzlar hisobdan chiqariladi',
    menuHint: 'Eski qarzlarni hisobdan chiqarish. Faqat Direktor.',
    through: 'Qaysi oygacha (shu oy ham)',
    explain:
      'Qarzlar oʻchirilmaydi — kechirilgani tarixda qoladi. Toʻlovlar, oldindan toʻlangan pul va keyingi oylar oʻzgarmaydi. Kassa, daromad va ustoz oyligiga taʼsir qilmaydi.',
    total: 'Jami hisobdan chiqariladi',
    students: 'Oʻquvchilar',
    studentCount: '{n} ta oʻquvchi',
    byPeriod: 'Oylar boʻyicha',
    byStudent: 'Oʻquvchilar boʻyicha',
    reason: 'Sabab',
    reasonPlaceholder: 'Masalan: tizimga oʻtish — hisobni noldan boshlaymiz',
    reasonHint: 'Kamida 3 ta belgi. «Kim nima qildi»da saqlanadi.',
    submit: 'Qarzlarni hisobdan chiqarish',
    confirmTitle: 'Qarzlar hisobdan chiqarilsinmi?',
    confirmText:
      '{n} ta oʻquvchining jami {amount} qarzi kechiriladi. Bu amalni qaytarib boʻlmaydi.',
    /** Joriy oy tanlangan (T-527): 2026-dekabrda shu oy adashib kechirilgan edi. */
    currentTitle: '«{month}» hali tugamagan',
    currentText:
      'Shu oy ham tanlangan: «{month}» uchun toʻlamaganlarning {amount} qarzi kechiriladi va ulardan bu oy uchun pul soʻralmaydi. Faqat eski qarzlarni chiqarmoqchi boʻlsangiz — oldingi oyni tanlang.',
    usePrevious: 'Faqat «{month}»gacha',
    confirmCurrentTitle: '«{month}» qarzi ham kechirilsinmi?',
    confirmCurrent: 'Ha, «{month}» ham kechirilsin',
    confirm: 'Ha, hisobdan chiqarish',
    cancel: 'Bekor qilish',
    done: '{n} ta oʻquvchining {amount} qarzi hisobdan chiqarildi.',
    empty: 'Bu oygacha qarz yoʻq',
    emptyHint: 'Boshqa oyni tanlang yoki hammasi allaqachon hisobdan chiqarilgan.',
  },
} as const;
