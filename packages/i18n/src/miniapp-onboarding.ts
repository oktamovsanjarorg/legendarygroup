/** C-03 Birinchi kirish (Q-111): «bog'lanmagan» emas — Mini App ichida ro'yxatdan o'tish. */
export const onboardingMessages = {
  onboarding: {
    title: 'Xush kelibsiz!',
    hint: 'Ism va familiyangizni yozing, keyin raqamingizni ulashing. Login va parol kerak emas.',
    /** T-229: havolasiz kelgan — oʻquvchi; ota-ona — farzandi yuborgan havola orqali. */
    fullName: 'Ism va familiya',
    fullNameHint:
      'Hujjatdagidek, masalan: Dilnura Allayarova. Ota-onalar farzandi yoki ustoz yuborgan havola orqali ulanadi.',
    pendingTitle: 'Soʻrov ustozga yuborildi',
    pendingHint: 'Ustoz tasdiqlagach, ilova shu yerda ochiladi.',
    typeOther: '✍️ Boshqa raqamni yozish',
    typedTitle: 'Markazga berilgan raqam',
    typedHint:
      'Markazda qaysi raqamingiz yozilgan boʻlsa — shuni yozing. Ustoz tekshirib tasdiqlaydi.',
    phone: 'Telefon raqami',
    send: 'Yuborish',
    share: '📱 Raqamni ulashish',
    checking: 'Raqam tekshirilmoqda…',
    declined: 'Raqam ulashilmadi. Kirish uchun raqamni ulashish kerak.',
    back: '← Orqaga',
    requestedTitle: 'Soʻrov yuborildi',
    requestedHint: 'Markaz xodimi tasdiqlagach, ilova shu yerda ochiladi. Odatda bir kun ichida.',
    refresh: 'Tekshirish',
    rejected:
      'Oldingi soʻrov rad etildi: {reason}. Raqamni qayta ulashib, yana urinib koʻrishingiz mumkin.',
    notYet: 'Hali tasdiqlanmagan. Birozdan keyin yana tekshiring.',
    conflict:
      'Bu raqam boshqa Telegram akkauntga ulangan. Markazga qoʻngʻiroq qiling — xodim eski ulanishni uzadi.',
    rateLimited: 'Urinishlar koʻp. 15 daqiqadan keyin qayta urinib koʻring.',
    oldClient:
      'Telegram ilovangiz eski. Yangilang yoki botda «Start» → «📱 Telefon raqamni ulashish».',
    backToBot: 'Botga qaytish',
  },
} as const;
