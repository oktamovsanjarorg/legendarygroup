# Bajarish rejasi

> Bu redesign qismi. Hamma ish (xatolar, yanvar hisobi, xavfsizlik, tezlik) bitta tartibda: [PLAN-FULL.md](PLAN-FULL.md); savollar: [QUESTIONS.md](QUESTIONS.md).
> Boshlanishi: Sanjar "bajartir" desa. Har bo'lak alohida PR (yoki a, b, c PR'lar), o'z testi va skrinshoti bilan. Hajm: S, M, L (nisbiy).
> PR chegarasi 400 qator (CLAUDE.md): L bo'laklar ichida bo'lingan. Har bo'lak boshida `docs/09-tasks.md` ga T-qator ochiladi (keyingi bo'sh ID: T-509).
> Model: **sonnet** odatiy; **opus** umumiy karkas, davomat va pulga tegadigan joylarda.

## Ketma-ketlik

```mermaid
flowchart LR
  R01[R-01 Dizayn tizimi] --> R03[R-03 Kirish, o'quvchi Bugun]
  R01 --> R05[R-05 Ota-ona asosiy]
  R01 --> R07[R-07 Xodim karkasi, Bugun]
  R01 --> R15[R-15 Bot matnlari]
  R01 --> R16[R-16 Sayt]
  R02[R-02 API: o'qish] --> R03
  R02 --> R07
  R02 --> R12[R-12 Statistika]
  R03 --> R04[R-04 O'quvchi natija, test]
  R05 --> R06[R-06 Ota-ona to'lov, xabar]
  R07 --> R08[R-08 Dars: davomat, baho]
  R07 --> R09[R-09 O'quvchilar, karta]
  R07 --> R10[R-10 To'lov, qarzdorlar]
  R07 --> R11[R-11 Guruhlar]
  R07 --> R12
  R11 --> R13[R-13 Testlar, ustoz]
  R09 & R10 & R11 --> R14[R-14 Qolgan xodim ekranlari]
  R04 & R06 & R08 & R12 & R13 & R14 & R15 & R16 --> R17[R-17 Yakun]
```

## Bo'laklar

| ID   | Nima                                                                                                                                                                                                                                                     | Maket                        | Model  | Hajm | Kutadi     |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- | ------ | ---- | ---------- |
| R-01 | **Dizayn tizimi.** a) `ui-core`: palitra, shriftlar (repoda), kontrast testlari; b) `ui-tg` mavjud komponentlar yangi ko'rinishda; c) yangi `Hero`, `NurStrip`, `Bars`, `Meter`, `Segment`, `Chips`, `Sheet`, Storybook                                  | `ds.css`, `ilova-10`         | opus   | L    | —          |
| R-02 | **API: faqat o'qish.** a) "hozirgi dars" va oy bo'yicha davomat ketma-ketligi (o'quvchi, ota-ona, karta); b) statistika yig'malari (tushum oylar, davomat haftalar, o'quvchilar soni, qarz); c) staging uchun namunaviy ma'lumot buyrug'i. Migratsiyasiz | —                            | sonnet | M    | —          |
| R-03 | **Kirish va o'quvchi.** Xush kelibsiz, so'rov, kutish; Bugun; Profil; 5 holat                                                                                                                                                                            | `ilova-01`, `02`, `05`, `10` | sonnet | M    | R-01, R-02 |
| R-04 | **O'quvchi: Natijalar va Test.** a) natijalar, bitta dars oynasi; b) test ro'yxati, yechish, natija (mantiq o'zgarmaydi)                                                                                                                                 | `ilova-03`, `04`             | sonnet | M    | R-03       |
| R-05 | **Ota-ona: Asosiy va Natijalar.** Tinch kun, e'tibor kerak, ikki farzand; natijalar, bitta test                                                                                                                                                          | `ilova-06`, `07`             | sonnet | M    | R-01, R-02 |
| R-06 | **Ota-ona: To'lov, Kela olmaydi, Xabarlar.** a) to'lovlar, to'lov qilish, chek holati; b) kela olmaydi oynasi; yozishmada faqat rang va shrift                                                                                                           | `ilova-08`, `09`             | sonnet | M    | R-05       |
| R-07 | **Xodim karkasi va Bugun.** a) `AppShell`, pastki tablar, ☰, kompyuter yon paneli; b) Bugun (direktor, ma'mur, ustoz); c) "Barcha bo'limlar"                                                                                                            | `panel-01`, `02`, `09`       | opus   | L    | R-01, R-02 |
| R-08 | **Dars: davomat va baho.** a) qator va baho katagi; b) saqlash xulosasi; c) oylik davomat. Faqat ko'rinish: navbat, 3 daqiqa, API o'zgarmaydi                                                                                                            | `panel-03`                   | opus   | M    | R-07       |
| R-09 | **O'quvchilar.** a) ro'yxat va filtrlar; b) so'rovlar, yangi o'quvchi; c) karta va amallar oynasi                                                                                                                                                        | `panel-04`, `05`             | sonnet | L    | R-07       |
| R-10 | **To'lov va qarzdorlar.** Qabul qilish, natija, qarzdorlar. Pul mantig'i (`packages/domain`, ledger) o'zgarmaydi                                                                                                                                         | `panel-06`                   | opus   | M    | R-07       |
| R-11 | **Guruhlar.** Ro'yxat; guruh sahifasi 4 bo'lim (xodim va ustozda bitta karkas)                                                                                                                                                                           | `panel-07`                   | sonnet | M    | R-07       |
| R-12 | **Statistika.** Telefon va kompyuter; "Moliya" shu sahifa ichiga (3-qaror)                                                                                                                                                                               | `panel-08`                   | opus   | M    | R-02, R-07 |
| R-13 | **Testlar (ustoz).** Bitta ro'yxat, yaratish, tahlil; T-279 (qog'oz test UI) shu yerda tugatiladi                                                                                                                                                        | `panel-10`                   | sonnet | M    | R-11       |
| R-14 | **Qolgan xodim ekranlari.** Asosiylari maketda (`panel-11`…`15`), qolgani [DESIGN.md](DESIGN.md) qoidalari bo'yicha: a) sozlamalar, xodimlar; b) oylik, xarajat, kassa, hisobot; c) lidlar, kalendar, audit, e'lonlar                                    | —                            | sonnet | L    | R-09…R-11  |
| R-15 | **Bot matnlari.** Birinchi qator, tugmalar, bitta nom. Yangi xabar turi yo'q (5-qaror)                                                                                                                                                                   | `bot-01`                     | sonnet | M    | R-01       |
| R-16 | **Sayt.** Bosh sahifa                                                                                                                                                                                                                                    | `sayt-01`                    | sonnet | S    | R-01       |
| R-17 | **Yakun.** Eski komponentlarni o'chirish (`ActionTile`, `KpiTile`, `IconTone`), `11-ux.md`, `ux/design-system.md`, `ux/screens.md` va `docs/ux/screens/` rasmlarini yangilash, birinchi yuklanish hajmini solishtirish, `redesign` → `main` PR           | —                            | sonnet | S    | hammasi    |

Jami 17 bo'lak: 5 ta opus, 12 ta sonnet.

## Parallel ketishi

Ko'pi bilan 3 ishchi (kunduzi 2):

1. **1-to'lqin:** R-01, R-02. Bir-biriga tegmaydi (`packages/ui-*` va `apps/api`).
2. **2-to'lqin:** R-03, R-05, R-07. Fayllari alohida: o'quvchi, ota-ona, xodim.
3. **3-to'lqin:** R-08, R-09, R-10. Har kuni ishlatiladigan xodim ekranlari birinchi.
4. **4-to'lqin:** R-04, R-06, R-11.
5. **5-to'lqin:** R-12, R-13, R-15.
6. **6-to'lqin:** R-14, R-16, keyin R-17.

R-09 va R-10 ikkalasi o'quvchi kartasidagi to'lov tugmasiga tegadi: karta R-09 da, to'lov formasi R-10 da yoziladi.

## Chiqarish

LG prod `main` ga merge bo'lganda emas, **reliz** chiqqanda yangilanadi (`release-please` → reliz → `cd-vps`, `production` muhiti tasdig'i bilan). Shunga qaramay bo'laklar `main` ga emas, **`redesign` integratsiya branch'iga** yig'iladi:

- `main` har doim relizga tayyor turishi kerak (shu davrda oddiy tuzatishlar chiqib turadi). Yarim eski, yarim yangi ekran relizga tushmasin.
- Ishchi o'z PR'ini `redesign` ga ochadi va CI yashil bo'lsa o'zi merge qiladi (skd tartibi). `main` ga faqat R-17 PR ochiladi; uni Sanjar "prodga chiqar" desa merge qilinadi, keyin reliz va `cd-vps`.
- Har to'lqin boshida `main` `redesign` ga olinadi. skd'da oxirgi PR `main` bilan to'qnashgan edi (#407): shuning uchun redesign davrida Mini App ko'rinishiga tegadigan boshqa vazifalar ham `redesign` ga ochiladi.
- Har to'lqin oxirida `stg update lg redesign`, Playwright bilan ko'rik va skrinshot Telegram'ga. Staging 12 soatdan keyin o'zi `main` ga qaytadi.
- Prod'ga **yaxlit** chiqadi (4-qaror). Chiqishdan oldin direktor staging'da ko'radi.
- Qaytarish: `cd-vps` ni oldingi teg bilan qo'lda ishga tushirish. Migratsiya yo'qligi uchun xavfsiz.

## Boshqa ishlar bilan to'qnashuv

| Ish                                           | Holati                                    | Redesign'da                                    |
| --------------------------------------------- | ----------------------------------------- | ---------------------------------------------- |
| UI polish 2–5 (ro'yxat, menyu, ☰, audit)     | hammasi `main` da (#229–#252, #300)       | to'qnashuv yo'q; ☰ va emoji qoidasi saqlanadi |
| UI polish 6 (grafikli statistika)             | ochiq, qaror kutgan                       | R-12 shuni bajaradi                            |
| F8 Track B (T-260…T-266: ota-ona va o'quvchi) | `main` da (#304, #306, #311)              | mantiq qoladi, ko'rinish R-03…R-06 da          |
| T-279 qog'oz test UI                          | to'xtatilgan (t1217-093832-8), API tayyor | R-13 ichida tugatiladi; alohida boshlanmasin   |
| Xabarlar (T-257, ADR 0012)                    | `main` da                                 | tuzilishiga tegilmaydi, faqat tokenlar         |
| Web panel (`apps/web`)                        | yopilmoqda (ADR 0008)                     | kirmaydi                                       |
| Ochiq PR'lar                                  | yo'q (2026-12-18)                         | —                                              |

## Xavflar

| Xavf                                                                            | Chora                                                                                                                 |
| ------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| 60 ga yaqin o'quvchi va ota-ona ilovaga shu hafta o'rgandi, ko'rinish o'zgaradi | Tablar va yo'llar o'zgarmaydi, faqat sahifa ichi; chiqishda botdan bitta qisqa xabar                                  |
| Davomat saqlash buziladi (navbat, 3 daqiqa, offline)                            | R-08 faqat ko'rinish; `data/attendance*` va API ga tegilmaydi; davomat e2e va 70 ta Mini App test fayli o'tishi shart |
| To'lov formasida xato                                                           | R-10 da `packages/domain` va API o'zgarmaydi; to'lov testlari va e2e o'tishi shart; opus                              |
| Testlar eski matn va tuzilishga bog'langan                                      | Har bo'lak o'z testlarini shu PR'da yangilaydi; `data-testid` va i18n kalitlari saqlanadi                             |
| Birinchi ochilish sekinlashadi (+55 KB shrift)                                  | `font-display: swap`, oldindan yuklash; R-17 da o'lchov, 2 soniya mezoni (11-ux §5) buzilmasin                        |
| `nur` sarig'i past kontrastli joyda matn bo'lib ishlatiladi                     | `ui-core` kontrast testi: `light` faqat `night` ustida matn foni                                                      |
| R-14 maketsiz: 60 ga yaqin ekran har xil chiqishi mumkin                        | Faqat R-01 komponentlari; har PR'da Storybook skrinshotlari; R-17 da umumiy ko'rik                                    |
| `redesign` uzoq yashasa `main` bilan to'qnashadi                                | Har to'lqinda `main` olinadi; UI vazifalari `redesign` ga                                                             |
| Statistika so'rovlari og'ir                                                     | `mv_monthly_revenue` va mavjud hisobot so'rovlari asosida; `EXPLAIN` PR'da                                            |

## Shu ish davomida topilganlar (redesign'dan tashqari)

- **Staging migratsiyasi buzilgan edi:** bazada `0061` branch'dan eski vaqt belgisi bilan qo'yilgan, `0060` umuman qo'llanmagan; `stg up lg` yiqilardi. Staging'da tuzatildi (ikki sinov jadvali o'chirilib, `0060` va `0061` tartib bilan qayta qo'llandi). Sabab: branch'ni staging'da sinash migratsiya tartibini buzishi mumkin.
- **Staging'da ma'lumot kam** (1 guruh, 7 o'quvchi, dars yo'q): ekranlarning ko'pi bo'sh holatda ko'rinadi. R-02 c shuni hal qiladi.
- **Ota-onalar kam ulangan** (123 o'quvchiga 27 ota-ona): "kelmadi" xabari deyarli hech kimga bormayapti. Dizaynda "Ota-onasiz" filtri va kartadagi taklif tugmasi bor, lekin asosiy ish markazda: ota-onalarni ulash.

## Sanjar tasdiqlashi kerak bo'lgan qarorlar

Javob bo'lmasa, birinchi variant qo'llanadi.

1. **Nom hamma joyda "Legendary Academy"** (domen va logodagi LA bo'yicha) yoki "Legendary Group" qoladi.
2. **Shrift: Source Serif 4 va Onest** (+55 KB) yoki matn tizim shriftida qoladi, faqat sarlavha serif (+21 KB).
3. **Direktorning 4-tabi "Statistika"**, moliya uning ichida, yoki "Moliya" tabi qoladi va statistika ☰ da.
4. **Prod'ga yaxlit bitta reliz** yoki ikki reliz: avval xodim ekranlari, keyin o'quvchi va ota-ona.
5. **"Kun yakuni" bot xabari hozircha yo'q** (maketda ko'rsatilgan, redesign'dan keyin alohida vazifa) yoki R-15 ichida qo'shiladi (yangi cron, opus).
6. **☰ menyuda 11 band**, qolgani "Barcha bo'limlar"da, yoki hozirgi to'liq ro'yxat qoladi.
