/** MS-36 Hisobni noldan boshlash (T-194, BR-39) — faqat Director. */
export const debtResetMessages = {
  debtReset: {
    title: 'Hisobni noldan boshlash',
    subtitle: 'Eski qarzlar kechiladi, tarixda qoladi',
    menuHint: 'Eski qarzlar kechiladi',
    through: 'Qaysi oygacha (shu oy ham)',
    waived: 'Kechiladi · {n} kishi',
    unchanged: 'Oʻzgarmaydi',
    unchangedHint: 'Toʻlovlar, oldindan toʻlangan pul, keyingi oylar, kassa va oyliklar',
    reason: 'Sabab',
    reasonPlaceholder: 'Masalan: tizimga oʻtish — hisobni noldan boshlaymiz',
    reasonHint: 'Kamida 3 ta belgi. «Kim nima qildi»da saqlanadi.',
    submit: '{amount}ni kechish',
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
