# Hozirgi holat va maqsad

> Manba: `main` (v0.25.0, 8aedca3), staging (2026-12-18, Playwright), Storybook, prod bazasidan faqat agregat sonlar (`prod-check sql lg`, 2026-12-18).

## 1. Tuzilish

| Qism               | Nima                                                                                                                |
| ------------------ | ------------------------------------------------------------------------------------------------------------------- |
| `apps/miniapp`     | Telegram Mini App: 5 rol (direktor, ma'mur, ustoz, ota-ona, o'quvchi). 158 yo'l (123 tasi xodimniki), 220 ta `.tsx` |
| `packages/ui-tg`   | Mini App komponentlari (24 ta), Tailwind + semantik tokenlar (`text-text-muted`, `bg-primary`)                      |
| `packages/ui-core` | Tokenlar: `PALETTE` (15 rang), `TYPOGRAPHY`. Mini App doim yorug' (Q-123, T-216)                                    |
| `packages/i18n`    | Hamma matn, jumladan bot xabarlari                                                                                  |
| `apps/bot`         | Bildirishnoma va raqam ulashish; ish Mini App'da (11-ux §1)                                                         |
| `apps/site`        | Ochiq sayt (Astro)                                                                                                  |
| `apps/web`         | Eski web panel: yopilmoqda (ADR 0008). **Redesign'ga kirmaydi**                                                     |
| `apps/storybook`   | 104 hikoya, shundan ~70 tasi Mini App ekranlari                                                                     |

Ranglar deyarli hamma joyda semantik token orqali berilgan (`text-text-muted` 281 marta, xom rang 15 joyda). Shu sabab tokenlarni almashtirish ilovaning ko'p qismini bir PR'da yangilaydi; qolgani ekran tuzilishi.

## 2. Prod'da haqiqatan nima ishlatiladi

Tizim 2026-11-14 dan ishlaydi. O'quvchi va ota-onalar asosan 14-dekabr haftasida ulangan.

| Ko'rsatkich                         | Son                                                                                                                                                                           |
| ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Foydalanuvchilar                    | 33 o'quvchi, 27 ota-ona, 4 ustoz, 3 ma'mur, 2 direktor (hammasi Telegram'ga ulangan)                                                                                          |
| Oxirgi 7 kunda kirgan               | 28 o'quvchi, 26 ota-ona, 3 ustoz, 2 direktor, 1 ma'mur                                                                                                                        |
| Kirishlar, 14 kun                   | o'quvchi 233, direktor 139, ota-ona 102, ma'mur 53, ustoz 13                                                                                                                  |
| Davomat belgilari                   | 915 (800 keldi, 115 kelmadi; "kechikdi" va "sababli" 0)                                                                                                                       |
| Davomatni kim oladi (butun davr)    | direktor 72 marta; ustoz va ma'mur 0                                                                                                                                          |
| Baholar                             | 83, hammasi uy vazifasi                                                                                                                                                       |
| To'lovlar                           | 25, hammasi naqd; ota-ona yuborgan chek 0                                                                                                                                     |
| Yangi o'quvchi so'rovi tasdiqlangan | 33 (14 kunda)                                                                                                                                                                 |
| O'quvchi yaratgan ota-ona taklifi   | 46 (14 kunda), 23 tasi qabul qilingan                                                                                                                                         |
| Yuborilgan bot xabarlari            | 309: xodimga vazifa 200, o'quvchi qabul qilindi 34, e'lon 27, yozishma 28, fayl 16, "kelmadi" 1                                                                               |
| Bo'sh jadvallar (0 qator)           | testlar, onlayn test urinishlari, savol-javob, xarajatlar, oyliklar, kassa yopish, tasdiqlash so'rovlari, murojaatlar, ota-ona cheklari, "kela olmaydi", o'quvchini muzlatish |
| Lidlar                              | 1                                                                                                                                                                             |

Xulosa:

1. **Eng faol rol: o'quvchi.** Uning bosh sahifasi esa "Ochiq testlar" bilan boshlanadi, prodda birorta test yo'q.
2. **Davomatni direktor oladi**, ustoz emas. Xodim "Bugun" sahifasi shuni birinchi o'ringa qo'yishi kerak.
3. **Pul faqat naqd.** To'lov formasi shu holat uchun eng qisqa bo'lishi kerak.
4. **☰ menyudagi 30 banddan ko'pi hali ishlatilmagan.** Ular yo'qolmaydi, lekin kundalik bandlar orasida turmasligi kerak.
5. **Bot xabarlarining 65% i xodimga boradi** va "ilovada falon bo'limni oching" deb tugaydi.
6. **Ota-onalar kam ulangan: 123 o'quvchiga 27 ota-ona.** Oxirgi 4 kundagi 19 ta "kelmadi"dan faqat 1 tasida ota-ona botda edi, shuning uchun "kelmadi" xabari bir marta ketgan. Tizimning asosiy va'dasi (ota-ona bilib turadi) hozir o'quvchilarning beshdan biriga ishlaydi. Ota-onani ulash har joyda ko'rinadigan amal bo'lishi kerak.

## 3. UI texnik qarzi

| Muammo                                                                                               | Dalil                                                            |
| ---------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| Brend yo'q: ko'k `#2563eb`, tizim shrifti, kulrang fon. Logotip faqat ochilish ekrani va yon panelda | `packages/ui-core/src/tokens/palette.ts`, `hozir/01`, `hozir/12` |
| Rangli ikonka kataklari (pushti, binafsha, sariq, ko'k, yashil) ma'no bermaydi                       | `hozir/02-direktor-menyu.png`, `screens/staff/menu-icons.ts`     |
| Bo'lim sarlavhalari BOSH HARFDA ("QABUL", "O'QUVCHILAR NATIJASI · SHU OY")                           | `hozir/01`, `hozir/04`                                           |
| Ro'yxatda har qatorda 3 ta rangli belgi; hamma qator bir xil ko'rinadi                               | `hozir/03-oquvchilar.png`                                        |
| Bo'sh ko'rsatkich kartalari ("Davomat —", "Test o'rtachasi —") joy egallaydi                         | `hozir/01`, `hozir/06`                                           |
| Bitta ma'lumot ikki marta (ota-onada qarz: "Diqqat" va qizil blok)                                   | `hozir/09-ota-ona-asosiy.png`                                    |
| Dars ekranida qator 90–135 px: har qatorda "Keldi", "Baho qo'yish", "Izoh yozish"                    | `hozir/07-dars-davomat.png`                                      |
| Guruh sahifasi 7 ta katak + 6 qatorli jadval bilan boshlanadi; o'quvchilar ikkinchi ekranda          | `hozir/04-guruh.png`                                             |
| O'quvchi kartasida 11 ta bir xil qator va 4 ta izoh matni                                            | `hozir/05-oquvchi-kartasi.png`                                   |
| Nom uch xil: bot "Legendary Group", ilova "Legendary", domen `legendary-academy.uz`                  | `packages/i18n/src/bot.ts`, `hozir/02`                           |
| Ota-onaga "Bo'limlar pastki menyuda paydo bo'ladi" deyiladi, ota-onada pastki menyu yo'q             | staging, ota-ona birinchi kirishi                                |
| Davomat holati uch xil chiziladi: belgi (ustoz), rangli doira (ota-ona), foiz (guruh)                | `hozir/07`, `hozir/10`, `hozir/08`                               |
| Grafik faqat ota-onada, xodimda statistika sahifasi yo'q (polish rejasining ochiq 6-bandi)           | `_archive/LG_UI_POLISH_PLAN.md`                                  |

## 4. Maqsadli tuzilish

Arxitektura o'zgarmaydi: yo'llar, API, ma'lumotlar modeli, ruxsatlar, davomat va to'lov mantig'i joyida qoladi. O'zgaradi:

- `ui-core`: yangi palitra va shriftlar ([DESIGN.md](DESIGN.md)); token nomlari saqlanadi, 3 ta yangi qo'shiladi.
- `ui-tg`: mavjud komponentlar yangi ko'rinishga o'tadi; yangi: `Hero`, `NurStrip`, `Bars`, `Meter`, `Segment`, `Chips`, `Sheet`.
- `apps/miniapp`: ekranlar tuzilishi ([FLOWS.md](FLOWS.md)); `data/` va API chaqiruvlari o'zgarmaydi.
- API: faqat o'qish uchun 2–3 ta yig'ma javob (statistika, "hozir" darsi). Migratsiya yo'q.
- Bot: matnlar va tugmalar. Yangi xabar turi faqat Sanjar tasdiqlasa.

Saqlanadigan qarorlar: Mini App doim yorug' (Q-123); ☰ + yon panel (polish 4-band); ota-onada tab yo'q (42-band); o'quvchi tablari Bugun, Testlar, Natijalar, Profil (40-band, Q-139); "Xabarlar" tuzilishi (T-257, ADR 0012); Telegram BackButton va MainButton; 5 holat; emoji ikonka o'rnida ishlatilmaydi (T-248).
