/** Bot xabarlari (11-ux.md §6: sarlavha → 1–3 qator → tugma). */
export const botMessages = {
  start: {
    title: '👋 Legendary Group oʻquv markaziga xush kelibsiz!',
    body: 'Davomat, baholar, toʻlovlar va markaz xabarlari — shu yerda.\nIlovani ochish uchun pastdagi tugmani bosing.',
  },
  help: {
    title: 'ℹ️ Yordam',
    body: '/start — bosh menyu\n/kelolmayman — darsga kelolmasligini oldindan aytish\n/help — yordam\nSavol boʻlsa — shu chatga yozing (matn, rasm yoki ovozli xabar), markaz javob beradi.',
  },
  staffInvite: {
    notOwn: 'Faqat oʻz telefon raqamingizni ulashing (pastdagi tugma orqali).',
    linked: '✅ Telegram akkauntingiz ulandi, {name}.',
    linkedBody: 'Tayyor. Ilovani pastdagi tugma bilan oching — parol kerak emas.',
    conflict:
      'Bu raqam yoki Telegram akkaunt tizimda boshqa profilga ulangan. Markaz administratoriga murojaat qiling (xodimlar — Direktorga: «Telegramni uzish»), soʻng raqamni qayta ulashing.',
  },
  /** "Telegram orqali kirish" (web, ADR 0006 §6): bot tasdiq so'raydi. */
  staffLogin: {
    title: '🔐 Boshqaruv paneliga kirish',
    body: 'Hozir web panelga Telegram orqali kirish soʻraldi. Siz boʻlsangiz — «Tasdiqlash»ni bosing (5 daqiqa ichida).\n\nSiz soʻramagan boʻlsangiz — tugmani bosmang.',
    confirmButton: '✅ Tasdiqlash',
    confirmed: '✅ Kirish tasdiqlandi. Brauzerga qayting.',
    expired:
      'Soʻrov muddati oʻtgan yoki allaqachon ishlatilgan. Web sahifada qayta urinib koʻring.',
  },
  parentOnboarding: {
    welcomeTitle: '👋 Legendary Group oʻquv markaziga xush kelibsiz!',
    welcomeBody:
      'Kirish uchun telefon raqamingizni ulashing — ota-ona, oʻquvchi, ustoz va xodimlar uchun bir xil. Login, parol yoki kod kerak emas.\n\n<i>Tugmani bosish orqali siz shaxsiy maʼlumotlarni qayta ishlashga rozilik bildirasiz.</i>',
    shareButton: '📱 Telefon raqamni ulashish',
    typeButton: '✍️ Boshqa raqamni yozish',
    linkedTitle: '✅ Profilingiz muvaffaqiyatli bogʻlandi, {name}!',
    linkedChildren:
      'Ulangan farzandlar:\n{children}\n\nIlovani ochish uchun pastdagi tugmani bosing.',
    alreadyLinked:
      '✅ Profilingiz allaqachon bogʻlangan, {name}.\n\nUlangan farzandlar:\n{children}',
    staffGreeting: '👋 Assalomu alaykum, {name}!\n\nIlovani ochish uchun pastdagi tugmani bosing.',
    pendingTitle: '⏳ Bogʻlanish soʻrovingiz koʻrib chiqilmoqda',
    pendingBody: 'Administrator arizangizni tasdiqlashi bilanoq sizga xabar yuboriladi.',
    unknownPhoneTitle: 'ℹ️ Raqam bazada topilmadi',
    unknownPhoneBody:
      'Telefon raqamingiz ({phone}) oʻquv markaz bazasida yoʻq.\n\nSiz ota-onamisiz yoki oʻquvchimisiz? Markazga boshqa raqam berilgan boʻlsa — «Boshqa raqamni yozish».',
    requestButton: '👨‍👩‍👧 Ota-ona sifatida soʻrov yuborish',
    childrenFallback: 'hozircha yoʻq',
    requestCreatedTitle: 'ℹ️ Soʻrov qabul qilindi',
    requestCreatedBody:
      'Telefon raqamingiz ({phone}) oʻquv markaz bazasida topilmadi.\n\nAdministratorga bogʻlanish soʻrovi yuborildi. Administrator tasdiqlashi bilanoq sizga xabar beramiz yoki markaz maʼmuriyatiga murojaat qiling.',
    rejectedBody:
      'Sizning soʻrovingiz rad etilgan.{reason}\n\nSavollar boʻlsa, markaz administratoriga murojaat qiling.',
    rejectedReason: '\nSabab: {reason}',
  },
  /** T-229 (Q-131): havolasiz kelgan — oʻquvchi; ism → raqam → ustoz tasdigʻi. */
  join: {
    studentGreeting:
      '🎓 Assalomu alaykum, {name}!\n\nIlovani ochish uchun pastdagi tugmani bosing.',
    inUse:
      'Bu oʻquvchi yoki telefon raqami boshqa Telegram akkauntga bogʻlangan. Administratorga murojaat qiling.',
    working: '⏳',
    askName:
      '✍️ Ustoz sizni tanishi uchun <b>ism va familiyangizni</b> yozing, hujjatdagidek.\n\nMasalan: <i>Dilnura Allayarova</i>\n\n<i>Ota-onalar farzandi yoki ustoz yuborgan havola orqali ulanadi.</i>',
    badName: 'Ism va familiyani toʻliq yozing (ikki soʻz). Masalan: Dilnura Allayarova',
    askPhone: 'Rahmat, <b>{name}</b>! Endi telefon raqamingizni ulashing 👇',
    linked:
      '✅ Xush kelibsiz, <b>{name}</b>! Siz markaz bazasida bor ekansiz — profilingiz ulandi.',
    pending:
      '⏳ Soʻrovingiz ustozga yuborildi. Ustoz tasdiqlagach shu yerga xabar keladi.\n\nMarkazga boshqa raqam berilgan boʻlsa — «Boshqa raqamni yozish».',
    guardianLinked:
      '✅ Xush kelibsiz! Bu raqam markazda farzandlaringizga yozilgan — siz ota-ona sifatida ulandingiz:\n{children}\n\nDavomat, baholar va toʻlovlar shu yerga keladi.',
    pendingTyped: '⏳ Soʻrovingiz ustozga yuborildi. Ustoz tasdiqlagach shu yerga xabar keladi.',
    rejected:
      'Ustoz sizni roʻyxatidan topa olmadi. Ism va raqamingizni tekshirib, /start orqali qayta yuboring yoki ustozingizga ayting.',
    inviteButton: '👨‍👩‍👧 Ota-onangizni ulang',
    inviteText:
      '👨‍👩‍👧 Bu havolani ota-onangizga yuboring yoki shu QR rasmni koʻrsating: telefon kamerasini tutishadi, raqamini ulashadi va davomat, baholar, toʻlovlarni koʻradi. Havola 7 kun amal qiladi, bir marta.\n\n{url}',
    inviteShare: '📤 Ota-onamga yuborish',
    shareText:
      'Legendary Group: davomatim, baholarim va toʻlovlarni koʻrish uchun shu havolani bosing.',
    notStudent: 'Bu tugma faqat oʻquvchi uchun.',
  },
  /** T-223: raqamni qoʻlda yozish (Telegram raqami boshqa boʻlsa). */
  typedPhone: {
    prompt: 'Hozir ishlatadigan telefon raqamingizni yozing, masalan: 90 123 45 67',
    invalid: 'Raqam notoʻgʻri. Masalan: 90 123 45 67 yoki +998 90 123 45 67',
    taken:
      'Bu raqam markaz bazasida boshqa akkauntga tegishli. Shu raqam bilan Telegram raqamini ulashing yoki markazga murojaat qiling.',
    requestCreated:
      'ℹ️ Soʻrov administratorga yuborildi ({phone}). Tasdiqlangach xabar beramiz.\n\nTezroq ulanish uchun: farzandingizdan yoki ustozdan ilovadagi «Ota-onani taklif qilish» havolasini soʻrang.',
  },
  /** T-558: oʻquvchining oʻzi yoki guruh uchun havola (`st_…`, `g_…`). */
  joinInvite: {
    student:
      '🎓 Assalomu alaykum! Bu havola <b>{name}</b> uchun.\n\nShu siz boʻlsangiz, pastdagi tugma bilan telefon raqamingizni ulashing 👇\n\n<i>Ota-onasi boʻlsangiz, farzandingizdan yoki ustozdan ota-onalar havolasini soʻrang.</i>',
    group: '🎓 Assalomu alaykum! Siz <b>{group}</b> guruhiga taklif qilindingiz.',
    invalid:
      'Bu havola eskirgan yoki almashtirilgan. Yangisini ustozingizdan soʻrang yoki shu yerda davom eting:',
  },
  /** T-222: ota-ona taklif havolasi (`/start gi_<token>`). */
  guardianInvite: {
    prompt:
      '👨‍👩‍👧 Siz <b>{student}</b>ning ota-onasi sifatida taklif qilindingiz.\n\nUlanish uchun pastdagi tugma bilan telefon raqamingizni ulashing — login va parol kerak emas.',
    invalid:
      'Bu taklif havolasi eskirgan yoki allaqachon ishlatilgan. Farzandingizdan yoki markazdan yangi havola soʻrang.',
    linked:
      '✅ Siz <b>{student}</b>ning ota-onasi sifatida ulandingiz!\n\nDavomat, baholar va toʻlovlarni ilovada koʻrasiz.',
    alreadyLinked: 'Siz <b>{student}</b>ning ota-onasi sifatida allaqachon ulangansiz.',
    ownPhone:
      'Bu raqam oʻquvchining oʻziniki. Havolani ota-onangizga yuboring — ular oʻz raqami bilan ulanadi.',
  },
  /** Q-99: xodimga yangi ish (bildirishnoma; matnda shaxsiy maʼlumot — ism xolos). */
  /** FR-ATT-5: davomat belgilanmagan eslatmasi. */
  attendanceReminder: {
    teacherTitle: '⏰ Davomat belgilanmagan',
    teacherBody: '{group}: dars boshlanganiga {min} daqiqa boʻldi. Iltimos, davomatni belgilang.',
    adminTitle: '⏰ 2 soatdan beri davomat belgilanmagan',
    adminBody:
      '{group}: dars boshlanganiga 2 soatdan oshdi, davomat hali belgilanmagan.\nUstoz: {teacher}',
    noTeacher: 'biriktirilmagan',
  },
  lessonReasons: { groupPaused: 'Guruh toʻxtatildi' },
  staffTask: {
    callTitle: '📞 Toʻlov boʻyicha qoʻngʻiroq',
    callOne: 'Qoʻngʻiroq qiling: {name}, toʻlov 4 haftadan beri kutilmoqda.',
    callMany: 'Qoʻngʻiroq qiling, toʻlov 4 haftadan beri kutilmoqda:',
    callMore: 'Yana {n} kishi — «Qarzdorlar» boʻlimida.',
    submissionTitle: 'Yangi toʻlov cheki',
    submissionBody: 'Chek navbatga tushdi. Ilovada «Toʻlov cheklari»ni oching.',
    submissionOverdueTitle: 'Chek 24 soatdan beri kutmoqda',
    submissionOverdueBody:
      'Toʻlov cheki hali koʻrib chiqilmadi. Ilovada «Toʻlov cheklari»ni oching.',
    ticketTitle: 'Murojaat: {name}',
    leadTitle: 'Saytdan yangi ariza',
    leadBody: '{name} ariza qoldirdi. Ilovada «Qiziqqanlar»ni oching.',
    linkTitle: 'Yangi bogʻlanish soʻrovi',
    linkBody: '{name} botga ulanmoqchi. Ilovada «Bogʻlanish soʻrovlari»ni oching.',
  },
  submission: {
    confirmed: '✅ Toʻlovingiz tasdiqlandi\n{student}: {amount}\nChek raqami: {number}',
    rejected:
      '❌ Toʻlov chekingiz rad etildi\n{student}: {amount}\nSabab: {reason}\n\nChekni ilovadagi «Toʻlash» orqali qayta yuboring. Savolingiz boʻlsa, shu chatga yozing.',
  },
  paymentReceipt: {
    text: '✅ Toʻlov qabul qilindi\n{student}: {amount}\nChek raqami: {number}',
    /** BR-40: qaysi muddat uchun (bo'lsa — matn oxiriga). */
    coverage: '\nMuddat: {from} — {until}',
    verify: 'Chekni tekshirish',
    /** Kiritilgan toʻlov bekor qilindi — «qabul qilindi» xabarini olganga. */
    cancelled:
      'Uzr, toʻlov yozuvi bekor qilindi. {student}: {amount}, chek {number}. Savolingiz boʻlsa, shu chatga yozing.',
    /** Bekor qilinib, darhol qayta kiritildi — ikki xabar oʻrniga bittasi. */
    corrected: '✅ Toʻlov yozuvi toʻgʻrilandi\n{student}: {amount}\nChek raqami: {number}',
    replaced: '\nAvvalgi chek {number} ({amount}) bekor qilindi.',
  },
  receiptUploadHelp: {
    title: '🧾 Toʻlov cheki',
    body: 'Chekni hisobingizga biriktirish uchun ilovadagi «Toʻlov» boʻlimiga kiring yoki administratorga murojaat qiling.',
  },
  unknownMessage: {
    title: 'ℹ️ Assalomu alaykum!',
    body: 'Barcha maʼlumotlar (davomat, dars jadvali, baholar va toʻlovlar) ilova ichida joylashgan.\n\nIlovani ochish uchun pastdagi tugmani bosing yoki /help buyrugʻidan foydalaning.',
  },
  /** BR-31a «Nega kelmadi?» javobi va FR-ATT-7 «Darsga kelolmayman» (tugma matnlari — `absenceMessages`). */
  absence: {
    thanks: 'Rahmat, ustozga yetkazildi',
    askText: '✍️ Sababini shu yerga bitta xabar qilib yozing.',
    closed: 'Davomat tuzatilgan, sabab kerak emas. Rahmat!',
    gone: 'Bu soʻrov topilmadi. Savolingiz boʻlsa, shu chatga yozing, markaz javob beradi.',
    button: '🤒 Darsga kelolmayman',
    forWhom: 'Kim darsga kelolmaydi?',
    whichDaySelf: 'Qaysi kuni darsga kelolmaysiz?',
    whichDay: '{name} qaysi kuni darsga kelolmaydi?',
    noDays: 'Yaqin ikki haftada dars yoʻq.',
    whySelf: '{day}: nega kelolmaysiz?',
    why: '{name}, {day}: nega kelolmaydi?',
    otherDay: '‹ Boshqa kun',
    savedSelf: '✅ Rahmat, ustozga yetkazildi.\n{day}: siz darsga kelmaysiz. Sababi: {reason}',
    saved: '✅ Rahmat, ustozga yetkazildi.\n{day}: {name} darsga kelmaydi. Sababi: {reason}',
    late: 'Bu dars boshlanib boʻlgan, endi oldindan aytib boʻlmaydi. Sababini shu chatga yozing, markaz koʻradi.',
    notForStaff: 'Bu boʻlim ota-ona va oʻquvchilar uchun.',
  },
  openApp: 'Ilovani ochish',
  /** T-262: ota-ona/oʻquvchi xabari ostidagi ish tugmasi (Mini App kerakli ekrani). */
  notifyAction: {
    result: 'Natijani koʻrish',
    pay: 'Toʻlash',
    reply: 'Javob yozish',
    startTest: 'Testni boshlash',
  },
  menuButton: 'Ilova',
  error: 'Kutilmagan xato yuz berdi. Birozdan keyin qayta urinib koʻring.',
} as const;
