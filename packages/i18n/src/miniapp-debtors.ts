/** MS-08 Qarzdorlar roʻyxati (T-132, T-530, T-561). */
export const debtorMessages = {
  debtors: {
    title: 'Qarzdorlar',
    owed: 'soʻm qarz',
    people: 'kishi toʻlamagan',
    buckets: { all: 'Hammasi', d0_7: '0–7 kun', d8_30: '8–30 kun', d30: '30+ kun' },
    bucketLabel: 'Kechikish muddati',
    search: 'Ism, ID yoki ota-ona raqami',
    clear: 'Tozalash',
    inBot: 'Botda bor · {n}',
    notInBot: 'Botda yoʻq, qoʻngʻiroq qiling · {n}',
    overdue: '{n} kun oʻtdi',
    /** Qatordagi qisqa shakl: «Kimyo (1-guruh) · 15 kun». */
    days: '{n} kun',
    notDue: 'muddati oʻtmagan',
    archived: 'arxivda',
    reminded: 'bugun eslatildi',
    call: 'Qoʻngʻiroq qilish',
    pay: 'Toʻladi',
    remind: 'Eslatma yuborish',
    card: 'Oʻquvchi kartochkasi',
    noTelegram:
      'Eslatma yetib bormaydi (ota-ona botga ulanmagan, botni bloklagan yoki «Xabar oladi» oʻchirilgan) — qoʻngʻiroq qiling.',
    remindSent: '{name}: eslatma yuborildi.',
    cancel: 'Yopish',
    more: 'Yana koʻrsatish',
    empty: 'Qarzdor yoʻq',
    emptyHint: 'Bu shart boʻyicha qarzdor oʻquvchi topilmadi.',
    remindAll: '{n} kishiga eslatish',
    /** «N kishiga eslatish» oynasi: avval koʻriladi, keyin yuboriladi (T-561). */
    bulk: {
      message: 'Boradigan xabar',
      messageNote: 'Har biriga oʻz farzandining ismi va summasi yoziladi.',
      list: 'Kimga · {n}',
      already: '{n} kishining ota-onasi bugun eslatma olgan, ularga ketmaydi.',
      nobody: 'Hozir eslatma yuboriladigan odam yoʻq.',
      send: 'Yuborish · {n} kishiga',
      sent: '{n} kishiga yuborildi',
      skipped: '{n} kishiga yuborilmadi: bugun eslatma olgan yoki toʻlab boʻlgan.',
      done: 'Tayyor',
    },
  },
} as const;
