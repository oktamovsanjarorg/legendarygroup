/**
 * Veb-panel qoʻllanmasi (W-36, T-627): eng kerakli ishlar, har biriga bitta gap. Ish nomi va
 * ruxsati — menyu bandidan (`nav.ts`); `to` — oʻsha bandning yoʻli. Tartib — ekrandagi tartib.
 */
export const webHelpMessages = {
  help: {
    title: 'Qoʻllanma',
    open: 'Ochish',
    tasks: [
      { to: '/students', text: 'Oʻquvchi qoʻshing va guruhga yozing.' },
      { to: '/payments/new', text: 'Toʻlov oling — chek oʻzi chiqadi.' },
      { to: '/debtors', text: 'Kim qarzdor ekanini koʻring.' },
      { to: '/attendance', text: 'Kim kelganini belgilang va tuzating.' },
      { to: '/payments/queue', text: 'Ota-ona yuborgan chekni tasdiqlang.' },
      { to: '/pnl', text: 'Tushum, xarajat va foydani koʻring.' },
      { to: '/payroll', text: 'Ustozlar oyligini hisoblang.' },
      { to: '/staff', text: 'Ustoz yoki administrator qoʻshing.' },
      { to: '/groups', text: 'Guruh oching, jadval va ustoz bering.' },
      { to: '/announcements', text: 'Guruhlarga eʼlon yuboring.' },
      { to: '/leads', text: 'Qiziqqanlarni yozib boring.' },
      { to: '/tests', text: 'Test oching va natijasini koʻring.' },
    ],
  },
} as const;
