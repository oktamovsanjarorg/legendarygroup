# To'liq reja: bajarilishi kerak bo'lgan hamma ish

> Holat: **taklif**. Sanjar bilan maslahatdan keyin boshlanadi; hozir hech narsa bajarilmagan (R-01a dan tashqari, u `redesign` da).
> Asos: [AUDIT.md](AUDIT.md). Redesign bo'laklari (R-01…R-17) [PLAN.md](PLAN.md) da batafsil; bu yerda ular qisqa va boshqa ishlar bilan bitta tartibda.
> Har bo'lak boshida `docs/09-tasks.md` ga T-qator ochiladi (keyingi bo'sh ID: T-510).

## Belgilar

- **Hajm:** S = 1 PR (400 qatorgacha), M = 2–3 PR, L = 4 va undan ko'p PR.
- **Tur:** B xato, O shoshilinch amaliy ish, F funksiya, R redesign, D texnik qarz, S xavfsizlik, P tezlik.
- **Model:** sonnet odatiy; opus pul, davomat va umumiy karkasga tegadigan joyda.
- **Qayerga:** redesign bo'laklari `redesign` branch'iga, qolgan hammasi `main` ga (oddiy PR, Sanjar "prodga chiqar" desa reliz).

## To'lqinlar

| To'lqin | Maqsad                                               | Bo'laklar                                                                 | Prod'ga                 |
| ------- | ---------------------------------------------------- | ------------------------------------------------------------------------- | ----------------------- |
| **0**   | Yanvargacha: pul va xatolar                          | O-01, D-01a, B-01, B-02, B-03, B-05, S-05                                 | darhol, tuzatish relizi |
| **1**   | Ota-onalarni ulash; redesign poydevori               | F-01, R-01 b–c, R-02, S-04                                                | F-01 va S-04 darhol     |
| **2**   | Uch rolning bosh sahifasi                            | R-03, R-05, R-07                                                          | `redesign` da yig'iladi |
| **3**   | Xodimning kundalik ishi                              | R-08, R-09, R-10, B-06                                                    | `redesign` da           |
| **4**   | O'quvchi va ota-onaning qolgan ekranlari, tezlik     | R-04, R-06, R-11, P-01                                                    | `redesign` da           |
| **5**   | Statistika, testlar, bot                             | R-12, R-13, R-15                                                          | `redesign` da           |
| **6**   | Qolgan ekranlar va chiqarish                         | R-14, R-16, R-17                                                          | yaxlit reliz            |
| **7**   | Relizdan keyin: qarz, xavfsizlik, kichik funksiyalar | D-01 b–d, D-02, D-03, D-05, B-04, S-01, S-03, S-08, P-03, P-04, F-02…F-06 | odatdagi relizlar       |
| Keyin   | Qaror yoki talab bo'lsa                              | D-04, F-07…F-10                                                           |                         |

0- va 1-to'lqin redesign'ga bog'liq emas va undan muhimroq: biri pulga, ikkinchisi tizimning asosiy va'dasiga tegadi.

```mermaid
flowchart LR
  subgraph T0[0-to'lqin]
    O01[O-01 Yanvar hisobi sinovi] --- D01a[D-01a Billing tekshiruvi]
    B[B-01, B-02, B-03, B-05]
    S05[S-05 Tiklash sinovi]
  end
  subgraph T1[1-to'lqin]
    F01[F-01 Ota-onani ulash]
    R01[R-01 Dizayn tizimi]
    R02[R-02 API: o'qish]
  end
  T0 --> T1
  R01 & R02 --> T2[2-to'lqin: R-03, R-05, R-07]
  T2 --> T3[3: R-08, R-09, R-10] --> T4[4: R-04, R-06, R-11, P-01] --> T5[5: R-12, R-13, R-15] --> T6[6: R-14, R-16, R-17, reliz]
  T6 --> T7[7: qarz, xavfsizlik, kichik funksiyalar]
```

## 0-to'lqin: yanvargacha

| ID    | Nima                                                                                                                                                                                                                                             | Nega                                                                                              | Hajm | Model  | Bog'liq | Xavf                                                                       | Qabul mezoni                                                                                                            |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------- | ---- | ------ | ------- | -------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| O-01  | **Yanvar hisobi sinovi.** Prod zaxirasi anonimlashtirilib staging'ga tiklanadi, soat 1-yanvarga suriladi: hisob yaratish, muddat, qarz eslatmasi, ota-ona ekrani va bot matni tekshiriladi. Natija: nechta hisob, jami summa, kimga xabar ketadi | Yanvar birinchi haqiqiy hisob oyi (AUDIT §4). Xato bo'lsa 120 oilaga noto'g'ri qarz xabari ketadi | M    | opus   | D-01a   | Staging'ga haqiqiy ma'lumot tushmasligi kerak (T-018 skripti)              | 28-dekabrgacha Sanjarga hisobot: hisoblar soni va summasi direktor kutgani bilan mos; nomuvofiqlik bo'lsa tuzatish PR'i |
| D-01a | **Billing mantig'ini tekshirish.** T-201…T-209 kodi BR-1…BR-25, BR-38…BR-40 bilan qatorma-qator solishtiriladi; har farq qizil test bilan                                                                                                        | 14-noyabrdagi katta commit to'liq tekshirilmagan; shu kod yanvarda birinchi marta to'liq ishlaydi | L    | opus   | —       | Topilgan xato ledger'ga tegishi mumkin: faqat yangi yozuv bilan tuzatiladi | Har BR uchun test nomi bor; topilgan farqlar ro'yxati PR'da; ledger o'zgarmasligi testi o'tadi                          |
| B-01  | To'lov oldindan ko'rishi `amount=0` da 500 beradi: kontraktda summa ≥ 1, forma summa 0 bo'lsa so'ramaydi                                                                                                                                         | Prodda 7 kunda 16 marta (AUDIT §3)                                                                | S    | opus   | —       | Past                                                                       | Qizil test: `amount=0` → 400 `VALIDATION`; Loki'da 7 kun shu xato yo'q                                                  |
| B-02  | Telegram `message is not modified` muvaffaqiyat deb hisoblanadi, ogohlantirish ketmaydi                                                                                                                                                          | 7 kunda 28 ta soxta "ish yiqildi" yozuvi: haqiqiy xato ular orasida yo'qoladi                     | S    | sonnet | —       | Past                                                                       | Qizil test; xabar holati `sent`; `alert: true` yozilmaydi                                                               |
| B-03  | Navbatda qolgan xabarlar: 24-noyabrdagi 3 ta e'lon nega `queued` qolganini topish; eskirgan xabarni qayta urinadigan yoki "yetmadi" deb belgilaydigan tozalovchi                                                                                 | Xabar jim yo'qoladi, hech kim bilmaydi                                                            | S    | sonnet | —       | Eski e'lon kech yuborilib qolmasin: muddati o'tgani yuborilmaydi           | 1 soatdan eski `queued` yo'q; yetmagan xabar "Yetib bormagan xabarlar"da ko'rinadi                                      |
| B-05  | Sertifikat yangilanishi: 16-dekabrdagi HTTP-01 xatosi sababini topish (edge → LG Caddy), yanvar yangilanishi o'tishini ta'minlash                                                                                                                | Sertifikat 2027-02-14 gacha; yangilanish o'tmasa ilova ochilmay qoladi                            | S    | sonnet | —       | Edge sozlamasi uch loyihaga umumiy                                         | Sinov yangilanishi (staging) o'tadi; muddatga 14 kun qolsa ogohlantirish bor                                            |
| S-05  | Contabo'da tiklash sinovi: S3 dagi oxirgi zaxiradan vaqtinchalik bazaga tiklash, qatorlar sonini prod bilan solishtirish, `restore.md` ni yangilash                                                                                              | Oxirgi sinov AWS'da bo'lgan; yangi joyda tiklanishi isbotlanmagan                                 | S    | sonnet | —       | Prod bazasiga tegilmaydi                                                   | Tiklash vaqti va natijasi runbook'da; oylik avtomatik sinov Contabo'ga moslangan                                        |

## 1-to'lqin: ota-onalar va poydevor

| ID       | Nima                                                                                                                                                                                                                                                                 | Nega                                                               | Hajm | Model  | Bog'liq | Xavf                                                                                  | Qabul mezoni                                                                                                          |
| -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ | ---- | ------ | ------- | ------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| F-01     | **Ota-onani ulash.** a) xodim: "Ota-onasiz o'quvchilar" sahifasi (guruh bo'yicha son), kartadan havola yoki QR; b) guruh uchun chop etiladigan QR varaq (PDF); c) o'quvchi "Bugun"ida ulanmaguncha eslatma; d) taklifni qabul qilish ekrani (`ilova-11`, `panel-15`) | 123 o'quvchidan 33 tasining ota-onasi xabar oladi (AUDIT §4)       | M    | sonnet | —       | Havola boshqa odamga tushishi: bir martalik, 7 kun, qabulda farzand ismi ko'rsatiladi | Staging'da uchala yo'l e2e o'tadi; prodda "ota-onasi ulangan o'quvchilar" soni haftalik hisobotda (`ops-prod-report`) |
| R-01 b–c | Dizayn tizimi: mavjud `ui-tg` komponentlari yangi ko'rinishda; yangi `Hero`, `NurStrip`, `Bars`, `Meter`, `Segment`, `Chips`, `Sheet`; Storybook                                                                                                                     | Hamma redesign bo'lagi shunga tayanadi. R-01a `redesign` da (#313) | L    | opus   | —       | [PLAN.md](PLAN.md) "Xavflar"                                                          | Har komponent Storybook'da 5 holat bilan; kontrast testlari yashil                                                    |
| R-02     | API, faqat o'qish: "hozirgi dars", oy bo'yicha davomat ketma-ketligi, statistika yig'malari; staging uchun namunaviy ma'lumot buyrug'i                                                                                                                               | Yangi ekranlar shu ma'lumotni so'raydi; staging'da ekranlar bo'sh  | M    | sonnet | —       | Og'ir so'rov: `EXPLAIN` PR'da                                                         | Har endpoint'da RBAC va "forbidden" testi; staging'da 3 guruh, 40 o'quvchi, 1 oylik dars va to'lov bor                |
| S-04     | Xato monitoringi: `level=error` va `alert: true` yozuvlari uchun Loki qoidasi → texnik Telegram chati (kuniga yig'ma, yangi turdagi xato darhol)                                                                                                                     | 1-xato bir hafta ko'rinmay yurgan                                  | S    | sonnet | B-02    | Shovqin: B-02 dan keyin yoqiladi                                                      | Sinov xatosi 5 daqiqada chatga keladi; bir xil xato soatiga bir martadan ko'p kelmaydi                                |

## 2–6-to'lqin: redesign

Batafsil: [PLAN.md](PLAN.md) (nima, maket, model, hajm, bog'liqlik, xavflar). Bu yerda qabul mezoni va yangi maketlar qo'shilgan.

| ID   | Nima                                                                                                                       | Maket                                       | Hajm | Model  | Bog'liq    | Qabul mezoni                                                                                               |
| ---- | -------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------- | ---- | ------ | ---------- | ---------------------------------------------------------------------------------------------------------- |
| R-03 | Kirish va o'quvchi: Bugun, Profil                                                                                          | `ilova-01`, `02`, `05`, `10`, `11`          | M    | sonnet | R-01, R-02 | Test yo'q bo'lsa tun blokida dars va davomat; ota-ona ulanmagan bo'lsa eslatma; 5 holat                    |
| R-04 | O'quvchi: Natijalar va Test                                                                                                | `ilova-03`, `04`                            | M    | sonnet | R-03       | Onlayn test e2e (boshlash, avtosaqlash, topshirish) o'zgarmagan holda o'tadi                               |
| R-05 | Ota-ona: Asosiy va Natijalar                                                                                               | `ilova-06`, `07`                            | M    | sonnet | R-01, R-02 | Qarz ekranda bir marta; **guruhdagi o'rin hech qayerda yo'q** (test bilan); ikki farzand ko'rinishi        |
| R-06 | Ota-ona: To'lov, Kela olmaydi, Xabarlar                                                                                    | `ilova-08`, `09`                            | M    | sonnet | R-05       | Chek yuborish staging'da boshidan oxirigacha (yuborish → ma'mur tasdig'i → PDF chek) e2e                   |
| R-07 | Xodim karkasi va Bugun                                                                                                     | `panel-01`, `02`, `09`                      | L    | opus   | R-01, R-02 | 390 va 1440 px; tablar va yo'llar o'zgarmagan; "Barcha bo'limlar"da eski 30 banddan hech biri yo'qolmagan  |
| R-08 | Dars: davomat va baho                                                                                                      | `panel-03`, `komp-02`                       | M    | opus   | R-07       | Qator 60 px dan oshmaydi; navbat, 3 daqiqa, offline testlari o'zgarishsiz yashil; klaviatura bilan saqlash |
| R-09 | O'quvchilar: ro'yxat, so'rovlar, karta                                                                                     | `panel-04`, `05`, `komp-01`                 | L    | sonnet | R-07       | Filtr chiplarida son; so'rovni tasdiqlash ro'yxatning o'zida; kompyuterda ro'yxat va karta yonma-yon       |
| R-10 | To'lov va qarzdorlar                                                                                                       | `panel-06`, `komp-03`                       | M    | opus   | R-07, B-01 | Naqd to'lov 30 soniyadan kam (11-ux §5); `packages/domain` va ledger diff'da yo'q                          |
| R-11 | Guruhlar                                                                                                                   | `panel-07`, `panel-16`                      | M    | sonnet | R-07       | Xodim va ustozda bitta karkas; o'quvchilar ro'yxati birinchi ekranda                                       |
| R-12 | Statistika                                                                                                                 | `panel-08`                                  | M    | opus   | R-02, R-07 | Sonlar hisobot API bilan mos (int test); T-227 yopiladi                                                    |
| R-13 | Testlar (ustoz), T-279 shu yerda                                                                                           | `panel-10`                                  | M    | sonnet | R-11       | Onlayn, qog'oz, savol-javob bitta ro'yxatda; qog'oz test javoblarini kiritish ishlaydi                     |
| R-14 | Qolgan xodim ekranlari                                                                                                     | `panel-11`…`15`, `komp-03` (endi maket bor) | L    | sonnet | R-09…R-11  | Har ekran faqat R-01 komponentlaridan; Storybook rasmi PR'da                                               |
| R-15 | Bot matnlari                                                                                                               | `bot-01`                                    | M    | sonnet | R-01       | Har xabarning birinchi qatori to'liq gap; nom bitta; i18n lint yashil                                      |
| R-16 | Sayt                                                                                                                       | `sayt-01`                                   | S    | sonnet | R-01       | Lighthouse: tezlik va qulaylik 90 dan yuqori                                                               |
| R-17 | Yakun: eski komponentlarni o'chirish, hujjatlar, o'lchov, `redesign` → `main`                                              | —                                           | S    | sonnet | hammasi    | Birinchi ochilish 2 soniya mezonidan (11-ux §5) oshmaydi; `11-ux.md`, `ux/*` yangilangan                   |
| B-06 | Ichki sahifa manzili bilan ochilganda bosh sahifaga qaytish: tasdiqlash va tuzatish                                        | —                                           | S    | sonnet | R-07       | Sahifani yangilash o'sha sahifada qoladi; botdagi chuqur havolalar ishlaydi                                |
| P-01 | Birinchi ochilish hajmi: `index` va `session` bo'laklarini bo'lish, `zod` ni formaga ko'chirish, shriftni oldindan yuklash | —                                           | M    | opus   | R-07       | Rol bo'lagidan oldingi JS 830 KB dan 500 KB gacha (siqilmagan); o'lchov PR'da                              |

## 7-to'lqin: relizdan keyin

| ID    | Nima                                                                                                                                  | Nega                                                                         | Hajm | Model  | Bog'liq | Xavf                                             | Qabul mezoni                                                              |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- | ---- | ------ | ------- | ------------------------------------------------ | ------------------------------------------------------------------------- |
| D-01b | Xabar mantig'ini tekshirish: T-109, T-113, T-208, T-304, T-305 (kim, qachon, necha marta xabar oladi)                                 | Ota-onalar ko'payganda xato xabar narxi oshadi                               | M    | opus   | F-01    | —                                                | Har xabar turi uchun: kimga, takrorlanmasligi, o'chirish sozlamasi testda |
| D-01c | Oylik, xarajat, kassa mantig'ini tekshirish: T-401, T-402, T-156, T-209 (BR va Q-30…Q-33 bilan)                                       | Prodda hali ishlatilmagan (0 qator): birinchi ishlatishdan oldin             | M    | opus   | —       | —                                                | BR bo'yicha testlar; namunaviy oy hisobi qo'lda hisob bilan mos           |
| D-01d | Hisobot, prognoz, audit, tasdiqlash so'rovlarini tekshirish: T-119, T-404, T-405, T-501, T-502                                        | Statistika (R-12) shu so'rovlarga tayanadi                                   | M    | sonnet | R-12    | —                                                | Sonlar xom ma'lumot bilan mos (int test)                                  |
| D-02  | T-147 2-bosqich: `password_hash`, `totp_secret`, `staff_invites`, `user_backup_codes` ni olib tashlash (migratsiya)                   | Ishlatilmaydigan sirli ustunlar bazada turibdi                               | S    | opus   | —       | Migratsiya: oldin yangi zaxira                   | Migratsiya staging'da o'tadi; kirish testlari yashil                      |
| D-03  | T-256: tickets API va jadvallarini olib tashlash (0 qator)                                                                            | O'lik kod                                                                    | S    | sonnet | —       | Migratsiya                                       | Hech bir ekran va test tickets'ga murojaat qilmaydi                       |
| D-05  | Hujjatlarni haqiqatga keltirish: `09-tasks.md` holatlari, ASVS (parol, TOTP yo'q), `06-infrastructure.md` (Contabo), ADR 0008 (Q-116) | 45 ta 🟨 ning ko'pi amalda tayyor; hujjat chalg'itadi                        | S    | sonnet | —       | —                                                | 🟨 faqat haqiqatan ochiq ish bo'lgan vazifalarda                          |
| B-04  | Migratsiya tartibi nazorati: CI'da vaqt belgisi tekshiruvi; `stg update` branch'dan keyin bazani tiklaydi                             | Staging bir marta buzilgan (PLAN.md)                                         | S    | sonnet | —       | —                                                | Tartibsiz migratsiya CI'da qizil                                          |
| S-01  | OWASP ZAP skanerini staging'da ishga tushirish va topilganini tuzatish                                                                | T-505 real muhitda sinalmagan                                                | S–M  | opus   | —       | —                                                | Hisobot `docs/security/` da; yuqori darajali topilma 0                    |
| S-03  | CSP'ni toraytirish: `connect-src` va `img-src` faqat o'z domen va fayl ombori                                                         | Hozir istalgan HTTPS manzilga ruxsat                                         | S    | sonnet | —       | Rasm yoki fayl yuklash buzilishi: staging'da e2e | CSP xatosiz e2e; `https:` umumiy ruxsati yo'q                             |
| S-08  | Renovate nega PR ochmayotganini topish va yoqish                                                                                      | Bog'liqliklar va xavfsizlik yangilanishlari kelmayapti                       | S    | sonnet | —       | Ko'p PR: haftalik guruhlangan                    | Haftada bitta guruhlangan PR ochiladi                                     |
| P-03  | k6 yuklama testini staging'da o'tkazish (200 foydalanuvchi, hisob yaratish, 1000 xabar)                                               | T-504 real muhitda sinalmagan                                                | S    | sonnet | R-02    | Staging uch loyihaga umumiy: tunda               | p95 < 300 ms yoki sekin so'rovlar ro'yxati                                |
| P-04  | HTTP metrikalari (so'rovlar, p95, 5xx) Prometheus'ga va bitta panel                                                                   | Hozir tezlik o'lchanmaydi                                                    | S    | sonnet | —       | —                                                | `prod-check prom` da LG p95 ko'rinadi                                     |
| F-02  | T-223: telefon raqamini qo'lda kiritish (Telegram raqami boshqa bo'lsa)                                                               | Ulanishdagi to'siq                                                           | S    | sonnet | F-01    | Begona raqam: xodim tasdig'i                     | So'rov xodimga tushadi, tasdiqsiz ulanmaydi                               |
| F-03  | E'longa fayl va rasm biriktirish (T-305 qolgani)                                                                                      | Maketda bor (`panel-15`)                                                     | S    | sonnet | R-14    | —                                                | Fayl ota-onaga botda yetadi                                               |
| F-04  | Tasdiqlash so'rovi yaratish formasi va so'rovchiga bot xabari (T-119 qolgani)                                                         | Hozir so'rov yaratib bo'lmaydi (0 qator)                                     | M    | opus   | D-01d   | Pulga tegadi                                     | Chegirma va storno so'rovi boshidan oxirigacha e2e                        |
| F-05  | Ota-ona: farzand jadvali va chek PDF'ini ilovada ochish (T-116 qolgani)                                                               | Chek hozir faqat botda                                                       | S    | sonnet | R-06    | —                                                | PDF ilova ichida ochiladi                                                 |
| F-06  | "Kun yakuni" bot xabari (direktor va ma'murga, 20:00)                                                                                 | 200 ta mayda vazifa xabari o'rniga bitta yig'ma ([PLAN.md](PLAN.md) 5-qaror) | M    | opus   | R-15    | Yangi cron: idempotent                           | Kuniga bitta xabar; qayta ishga tushirish takrorlamaydi                   |

## Keyin (qaror yoki talab bo'lsa)

| ID   | Nima                                                                    | Qachon                                                    | Hajm |
| ---- | ----------------------------------------------------------------------- | --------------------------------------------------------- | ---- |
| D-04 | Web panel: 30 kun foydalanishni o'lchash, keyin yopish yoki saqlash     | [QUESTIONS.md](QUESTIONS.md) 11-savol                     | S–L  |
| F-07 | T-280: test shablonlari, bloklar (DTM), yozma javoblar                  | Ustozlar onlayn testni ishlata boshlasa (hozir 0 urinish) | L    |
| F-08 | T-281: Rasch va daraja                                                  | Bir testni 15 dan ko'p o'quvchi topshirsa                 | M    |
| F-09 | Bo'limli test yaratish UI, Excel'ni botga yuborish (T-302 qolgani)      | F-07 bilan birga                                          | M    |
| F-10 | SMS kanali (T-314 tayyor, o'chiq): botda yo'q ota-onaga "kelmadi" SMS'i | F-01 dan keyin ham ko'p ota-ona ulanmasa (12-savol)       | M    |
| —    | T-507 v1.0 reliz                                                        | Redesign relizi, S-05 va 30 kun barqaror ishdan keyin     | S    |

## Jami hajm

| Tur                            | Bo'lak | S   | M   | L   |
| ------------------------------ | ------ | --- | --- | --- |
| Redesign (R, R-01a siz)        | 17     | 2   | 11  | 4   |
| Xato (B)                       | 6      | 6   | 0   | 0   |
| Shoshilinch va funksiya (O, F) | 7      | 3   | 4   | 0   |
| Texnik qarz (D)                | 7      | 3   | 3   | 1   |
| Xavfsizlik (S)                 | 5      | 5   | 0   | 0   |
| Tezlik (P)                     | 3      | 2   | 1   | 0   |
| **Jami (0–7-to'lqin)**         | **45** | 21  | 19  | 5   |

Taxminan 85–95 PR. Uch ishchi bilan: 0-to'lqin 3–4 kun, 1-to'lqin 4–5 kun, redesign (2–6) 2–2,5 hafta, 7-to'lqin 1 hafta. Bu chama, o'lchov emas.

## Umumiy xavflar

| Xavf                                                                      | Chora                                                                                             |
| ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Yanvar hisobi redesign bilan bir vaqtga to'g'ri keladi                    | 0-to'lqin `main` ga va alohida tuzatish relizi bilan chiqadi; redesign relizi 1-yanvardan keyin   |
| `redesign` uzoq yashasa `main` dagi tuzatishlar bilan to'qnashadi         | Har to'lqin boshida `main` olinadi; 0- va 1-to'lqin UI ga kam tegadi (F-01 dan tashqari)          |
| F-01 ekranlari eski ko'rinishda chiqib, keyin redesign'da qayta chiziladi | F-01 mantiq va oddiy ekran bilan chiqadi (qiymat darhol), ko'rinishi R-03 va R-09 da yangilanadi  |
| Tekshiruvlar (D-01) ko'p xato topib, rejani surib yuboradi                | D-01a faqat yanvar oqimiga tegadigan qismdan boshlanadi; qolgan topilmalar alohida vazifa bo'ladi |
| Ishchilar soni cheklangan (3 ta, xotira bilan bo'linadi)                  | To'lqin ichida fayllari kesishmaydigan bo'laklar parallel; opus bo'laklar bittadan                |
