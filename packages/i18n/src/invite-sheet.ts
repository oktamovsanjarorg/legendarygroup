/** Botga yuboriladigan QR fayllari tagidagi yozuv (F-01, T-558, T-581). */
export const inviteSheetMessages = {
  poster: 'QR: {name}\n{who}, {date} gacha',
  who: { student: 'Oʻquvchi uchun', guardian: 'Ota-onasi uchun', group: 'Guruh uchun' },
  cards: 'QR kartalar: {name}, {n} ta. Chop etib, qirqib tarqating.',
  cardsFileName: 'QR kartalar',
} as const;
