/** T-225: guruh boʻyicha toʻlov (Sherzod modeli) — guruh → roʻyxat → «Toʻladi». */
export const groupPayMessages = {
  groupPay: {
    title: 'Toʻlovlar',
    hint: 'Kim shu oy toʻlagan, kim qarzdor. Naqd yoki karta bilan toʻlasa — «Toʻladi»ni bosing.',
    group: 'Guruh',
    chooseGroup: 'Guruhni tanlang',
    noGroups: 'Hali guruh yoʻq',
    method: 'Toʻlov usuli',
    paidCount: 'Toʻlagan',
    debtors: 'Qarzdor',
    collected: 'Yigʻildi',
    pay: 'Toʻladi · {amount}',
    status: {
      paid: 'Toʻlagan',
      partial: 'Qisman',
      unpaid: 'Qarzdor',
      none: 'Hisob yoʻq',
    },
    dueLine: 'Oylik {due} · toʻlangan {paid}',
    advance: 'Oldindan toʻlangan: {amount} (keyingi hisobga oʻtadi)',
    payAny: 'Toʻlov',
    /** T-530: summa bir necha oyniki — qaysi oylar ekani. */
    debtMonths: '{months} uchun',
    otherDebt: 'boshqa guruhdagi qarzi bilan (+{amount})',
    confirmTitle: '{name}: {amount} — {method}',
    confirm: 'Tasdiqlash',
    otherAmount: 'Boshqa summa yoki muddat',
    done: '{name}: toʻlov saqlandi, chek {no}',
    search: 'Oʻquvchini qidirish',
    empty: 'Bu guruhda shu oy oʻquvchi yoʻq',
  },
} as const;
