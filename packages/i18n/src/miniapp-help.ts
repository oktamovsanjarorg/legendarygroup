import type { HelpSection } from './web-help-sections-org.js';

/**
 * Mini App — xodim: yordam (MS-34, T-163). Yo'llar — telefondagi menyu bandlari nomlari bilan
 * bir xil (T-545): pastki panel, «Moliya», «Yana», «Boshqa imkoniyatlar». «Yangi oʻquvchi» va
 * «Qabul» — «Bugun»da; Eʼlonlar va Yetib bormagan — Xabarlar ichida.
 */
const helpSections: readonly HelpSection[] = [
  {
    id: 'kirish',
    title: 'Kirish',
    items: [
      {
        id: 'kirish',
        q: 'Tizimga qanday kiraman?',
        steps: [
          'Ilovani oching → «📱 Raqamni ulashish».',
          'Raqamingiz «Xodimlar»dagi raqam bilan bir xil boʻlsa — darhol kirasiz. Parol yoʻq.',
        ],
      },
      {
        id: 'kirish-muammo',
        q: 'Kira olmayapman — nima qilay?',
        steps: [
          '«Raqamingiz bazada yoʻq» chiqsa: Direktor «Xodimlar» → xodim → «Ism va raqamni tuzatish»da raqamni tekshirsin.',
          '«Boshqa Telegram akkauntga ulangan» chiqsa: Direktor xodim kartasida «Telegramni uzish»ni bossin, soʻng raqamni qayta ulashing.',
        ],
      },
      {
        id: 'rol',
        q: 'Boshqa rolga qanday oʻtaman?',
        steps: ['Ilova yuqorisidagi ⋮ → «Sozlamalar» → rolni tanlang.'],
      },
    ],
  },
  {
    id: 'oquvchilar',
    title: 'Oʻquvchilar',
    permission: 'student.manage',
    items: [
      {
        id: 'oquvchi-qoshish',
        q: 'Yangi oʻquvchini qanday qoʻshaman?',
        steps: [
          '«Bugun» → «Yangi oʻquvchi»: ism, ota-ona raqami, guruh va boshlash kuni.',
          'Oy oʻrtasida boshlasa, birinchi oy summasi qolgan darslarga qarab hisoblanadi — saqlashdan oldin koʻrinadi.',
        ],
      },
      {
        id: 'ota-ona',
        q: 'Ota-onani botga qanday ulayman?',
        steps: [
          'Oʻquvchi kartasi → ota-ona raqamini kiriting.',
          'Ota-ona ilovani ochib shu raqamni ulashsa, oʻzi bogʻlanadi.',
        ],
        note: 'Raqam mos kelmasa, soʻrov «Bogʻlanish soʻrovlari»ga tushadi.',
      },
      {
        id: 'guruh-harakati',
        q: 'Koʻchirish, muzlatish, guruhdan chiqarish qanday?',
        steps: [
          'Oʻquvchi kartasi → guruhi → kerakli amal.',
          'Muzlatish — kamida 14 kun; shu davr darslari hisobdan ayriladi.',
        ],
      },
      {
        id: 'lid',
        permission: 'lead.manage',
        q: 'Qiziqqanlar bilan qanday ishlayman?',
        steps: [
          '«Yana» → «Boshqa imkoniyatlar» → «Qiziqqanlar»: qoʻshish, holatini almashtirish, yozilsa — guruhga yozish.',
        ],
      },
    ],
  },
  {
    id: 'pul',
    title: 'Pul',
    items: [
      {
        id: 'tolov',
        permission: 'payment.create',
        q: 'Naqd yoki karta toʻlovini qanday kiritaman?',
        steps: [
          '«Moliya» → «Toʻlovlar» → guruh → oʻquvchi yonidagi «Toʻladi».',
          'Chek ota-onaga botdan boradi (botga ulangan boʻlsa).',
        ],
      },
      {
        id: 'chek',
        permission: 'payment.review',
        q: 'Ota-ona yuborgan chekni qanday tekshiraman?',
        steps: [
          '«Yana» → «Boshqa imkoniyatlar» → «Toʻlov cheklari»: rasm va summani bank ilovasi bilan solishtiring.',
          '«Tasdiqlash» yoki sabab bilan rad etish — ota-onaga natija boradi.',
        ],
      },
      {
        id: 'qarz',
        permission: 'payment.review',
        q: 'Qarzdorlarga qanday eslataman?',
        steps: [
          '«Moliya» → «Qarzdorlar» («Hammasi») → «N kishiga eslatish»: kimga va qanday xabar borishi koʻrinadi, keyin «Yuborish».',
          'Bittasiga: oʻquvchi → «Eslatma yuborish».',
          'Muddatdan 3 kun oldin, oʻsha kuni, 3 va 7 kundan keyin eslatma oʻzi ketadi.',
        ],
      },
      {
        id: 'chegirma',
        permission: 'discount.grant',
        q: 'Chegirma qanday beriladi?',
        steps: ['«Yana» → «Boshqa imkoniyatlar» → «Chegirmalar» yoki oʻquvchi kartasi.'],
        note: 'Admin limitidan katta chegirma Direktor tasdigʻiga ketadi.',
      },
      {
        id: 'storno',
        permission: 'payment.reverse',
        q: 'Xato toʻlovni qanday bekor qilaman?',
        steps: ['«Moliya» → «Toʻlovlar tarixi» → toʻlov → bekor qilish yoki qaytarish.'],
        note: 'Admin oʻsha kuni oʻzi bekor qiladi; keyin va pul qaytarishda Direktor tasdigʻi kerak.',
      },
      {
        id: 'kassa',
        permission: 'cash.close',
        q: 'Kassani qanday yopaman?',
        steps: [
          '«Yana» → «Boshqa imkoniyatlar» → «Kassa» → sanalgan naqdni kiriting; farq boʻlsa — sababini yozing.',
        ],
      },
    ],
  },
  {
    id: 'darslar',
    title: 'Darslar',
    permission: 'group.manage',
    items: [
      {
        id: 'guruh',
        q: 'Guruh qanday ochiladi?',
        steps: [
          'Avval «Yana» → «Boshqa imkoniyatlar»da «Kurslar» va «Xonalar»ni kiriting.',
          '«Yana» → «Guruhlar» → yangi guruh: kurs, xona, jadval, ustoz.',
        ],
        note: 'Xona yoki ustoz band boʻlsa, ilova ogohlantiradi.',
      },
      {
        id: 'dars',
        q: 'Darsni koʻchirish yoki bekor qilish qanday?',
        steps: ['«Yana» → «Dars jadvali» → dars → koʻchirish, bekor qilish, oʻrinbosar.'],
        note: 'Bekor qilingan dars puli keyingi oy hisobidan ayriladi; oʻrniga dars qoʻyilsa — ayrilmaydi.',
      },
      {
        id: 'test',
        permission: 'test.manage',
        q: 'Test natijalarini qanday kiritaman?',
        steps: [
          '«Guruhlar» → guruh → «Testlar va natijalar» → «Test yaratish».',
          '«Namuna shablonni botga yuborish» → faylni toʻldiring → «Excel fayl tanlash».',
          'Mos kelmaganlarni tasdiqlang → «Import qilish» → «Natijalarni eʼlon qilish».',
        ],
        note: 'Eʼlondan keyin ota-onalarga natija boradi, ballar oʻzgarmaydi.',
      },
      {
        id: 'davomat',
        permission: 'attendance.edit_past',
        q: 'Oʻtgan kun davomatini qanday tuzataman?',
        steps: [
          '«Davomat» → guruh → dars → belgini oʻzgartiring. Kim va qachon oʻzgartirgani yozib boriladi.',
        ],
      },
    ],
  },
  {
    id: 'aloqa',
    title: 'Aloqa',
    permission: 'announcement.send',
    items: [
      {
        id: 'elon',
        q: 'Eʼlon va ota-ona xabarlari qayerda?',
        steps: [
          '«Yana» → «Xabarlar» — ota-ona va oʻquvchilarga javob.',
          '«Xabarlar» yuqorisida: «Eʼlonlar» — yangi eʼlon; «Yetib bormagan xabarlar» — kimga xabar bormagani va sababi.',
        ],
      },
    ],
  },
  {
    id: 'boshqaruv',
    title: 'Boshqaruv',
    items: [
      {
        id: 'xodim',
        permission: 'staff.manage',
        q: 'Xodim qanday qoʻshiladi yoki bloklanadi?',
        steps: [
          '«Yana» → «Boshqa imkoniyatlar» → «Xodimlar» → «Xodim qoʻshish»: ism, Telegram raqami, rol.',
          'Ketsa — kartasida «Bloklash»: darhol chiqariladi.',
        ],
      },
      {
        id: 'sorov',
        permission: 'approval.decide',
        q: 'Admin soʻrovlarini qanday tasdiqlayman?',
        steps: [
          'Botdagi xabardan yoki «Yana» → «Boshqa imkoniyatlar» → «Tasdiqlash soʻrovlari»dan.',
        ],
        note: '48 soat javobsiz qolsa, soʻrov oʻzi bekor boʻladi.',
      },
      {
        id: 'oylik',
        permission: 'payroll.manage',
        q: 'Ustozlar oyligi qanday hisoblanadi?',
        steps: [
          '«Moliya» → «Oyliklar»: avval har ustozga shartnoma kiriting.',
          'Oy tugagach «Hisoblash» → tekshirish, bonus yoki jarima → tasdiqlash → toʻlandi.',
        ],
        note: 'Avans keyingi oylikdan oʻzi ushlanadi.',
      },
      {
        id: 'moliya',
        permission: 'finance.view',
        q: 'Foyda, hisobot va prognoz qayerda?',
        steps: [
          '«Moliya» — foyda va zarar.',
          '«Moliya» → «Hisobotlar» — Excel yoki PDF fayl bot chatingizga keladi.',
          '«Moliya»: Xarajatlar yonidagi «+ Qoʻshish» — yangi chiqim.',
          '«Moliya» → «Hisobotlar» → «Prognozlar» — kutilayotgan tushum va ketish xavfi bor oʻquvchilar.',
        ],
      },
      {
        id: 'sozlama',
        permission: 'settings.manage',
        q: 'Markaz sozlamalarini qanday oʻzgartiraman?',
        steps: ['«Yana» → «Sozlamalar»: markaz, kartalar, toʻlov muddati, jarima, vaqtlar.'],
      },
    ],
  },
];

export const staffHelpMessages = {
  staffHelp: {
    title: 'Qoʻllanma',
    search: 'Savol yoki soʻz boʻyicha qidirish',
    clear: 'Tozalash',
    empty: 'Hech narsa topilmadi.',
    sections: helpSections,
  },
  staffSessions: {
    title: 'Kompyuterdagi kirishlar',
    hint: 'Brauzerda ochilgan panel. Tanimagan qurilma boʻlsa — chiqaring.',
    empty: 'Brauzerda ochiq kirish yoʻq.',
    unknown: 'Nomaʼlum qurilma',
    end: 'Chiqarish',
    endTitle: 'Bu qurilmadan chiqarilsinmi?',
    endAll: 'Hammasidan chiqish',
    endAllTitle: 'Barcha brauzerlardan chiqilsinmi?',
  },
} as const;
