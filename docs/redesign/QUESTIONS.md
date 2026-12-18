# Sanjar hal qilishi kerak bo'lgan savollar

> Har savolda tavsiya qilingan variant **qalin**. Javob bo'lmasa, tavsiya qo'llanadi (playbook §2), bundan mustasno: ⛔ belgili savollar javobsiz boshlanmaydi.
> 1–6 savollar [PLAN.md](PLAN.md) dagi redesign qarorlari; bu yerda to'liq ro'yxatda takrorlangan.

## Hal qilingan

| Savol                       | Qaror                                                                                                      |
| --------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Ota-onaga o'quvchi reytingi | **Ko'rsatilmaydi** (Sanjar, 2026-12-18; Q-42). Kodda yopilgan (#308), maketdan olib tashlandi (`ilova-07`) |

## Shoshilinch (0- va 1-to'lqin)

| #    | Savol                                                                                                | Variantlar                                                                                                                                                                            | Nega muhim                                                                                          |
| ---- | ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| 7 ⛔ | 1-yanvardan haqiqiy hisob va qarz eslatmalari ota-onalarga ketsinmi?                                 | **a) Ha, lekin avval staging'da sinov (O-01) va 28-dekabrgacha hisobot; nomuvofiqlik bo'lsa eslatmalar vaqtincha o'chiriladi.** b) Yanvar ham noldan (eslatmalar o'chiq). c) Sinovsiz | Birinchi haqiqiy hisob oyi; 120 oilaga xabar ketadi (AUDIT §4)                                      |
| 8    | Topilgan 3 ta prod xatosi (B-01…B-03) redesign'ni kutmasdan alohida tuzatish relizi bilan chiqsinmi? | **a) Ha, darhol.** b) Redesign relizi bilan birga                                                                                                                                     | Bittasi to'lov formasida, 11-dekabrdan beri                                                         |
| 9    | Ota-onalarni kim ulaydi?                                                                             | **a) Ikkala yo'l: markazda QR va havola (xodim), ilovada eslatma (o'quvchi); haftalik son hisobotda.** b) Faqat xodim. c) Faqat o'quvchi                                              | 123 o'quvchidan 90 tasining ota-onasi xabar olmaydi; o'quvchilarning o'zi ham faqat 33 tasi ilovada |
| 10   | Davomatni kim oladi: ustozmi yoki direktor va ma'murmi?                                              | **a) Hozirgidek direktor va ma'mur; ilova shunga moslanadi (Bugun'da "olinmagan dars" birinchi), ustozga eslatma qoladi.** b) Yanvardan ustozlar: markaz ichki qoidasi kerak          | Prodda ustoz 0 marta davomat olgan. Bu dizayn emas, tartib masalasi                                 |
| 11   | Xato monitoringi qanday bo'lsin?                                                                     | **a) Mavjud Loki + Telegram chati (S-04), yangi xizmat yo'q.** b) Sentry (tashqi xizmat, alohida hisob)                                                                               | Xatolar hozir faqat qo'lda qidirilganda topiladi                                                    |

## Redesign

| #   | Savol                                                         | Variantlar                                                                                                                                             |
| --- | ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | Nom                                                           | **a) Hamma joyda "Legendary Academy"** (domen va LA logosi). b) "Legendary Group" qoladi                                                               |
| 2   | Shrift                                                        | **a) Source Serif 4 va Onest (+55 KB).** b) Matn tizim shriftida, faqat sarlavha serif (+21 KB)                                                        |
| 3   | Direktorning 4-tabi                                           | **a) "Statistika", moliya uning ichida.** b) "Moliya" qoladi, statistika ☰ da                                                                         |
| 4   | Prod'ga chiqarish                                             | **a) Yaxlit bitta reliz, 1-yanvardan keyin.** b) Ikki reliz: avval xodim, keyin o'quvchi va ota-ona                                                    |
| 5   | "Kun yakuni" bot xabari                                       | **a) Redesign'dan keyin alohida (F-06).** b) R-15 ichida                                                                                               |
| 6   | ☰ menyu                                                      | **a) 11 band, qolgani "Barcha bo'limlar"da.** b) Hozirgi to'liq ro'yxat                                                                                |
| 12  | Redesign bo'laklarini `redesign` branch'iga kim merge qiladi? | **a) Ishchi o'zi, CI yashil bo'lsa (faqat `redesign` ga; `main` ga faqat Sanjar buyrug'i bilan).** b) Har PR'ni Sanjar ko'radi (sekin: 40 ga yaqin PR) |
| 13  | PR #312 va shu PR                                             | **a) Shu PR #312 ni o'z ichiga oladi: #312 yopiladi, shu PR `main` ga merge qilinadi (faqat hujjat).** b) Avval #312, keyin shu PR                     |

12-savol global qoidaga ("ishchi o'zi merge qilmaydi") istisno so'raydi: aniq ruxsat bo'lmaguncha ishchilar `redesign` ga ham o'zi merge qilmaydi.

## Keyinroq (7-to'lqin va undan keyin)

| #   | Savol                                                                         | Variantlar                                                                                                                                                 |
| --- | ----------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 14  | Web panel (`apps/web`, 226 fayl)                                              | **a) Muzlatiladi (yangi ish yo'q, redesign kirmaydi), 30 kun o'lchanadi; hech kim kirmasa yopiladi.** b) Hozir yopiladi. c) Mini App bilan teng yuritiladi |
| 15  | Botda yo'q ota-onalarga SMS (T-314 tayyor, o'chiq)                            | **a) Hozircha yo'q; F-01 dan bir oy keyin ulanmaganlar soniga qarab.** b) Hozir yoqiladi (provayder va xabar narxi kerak)                                  |
| 16  | Ishlatilmayotgan bo'limlar (oylik, xarajat, kassa yopish, tasdiqlash so'rovi) | **a) "Barcha bo'limlar"da turadi, birinchi ishlatishdan oldin tekshiriladi (D-01c).** b) Menyudan vaqtincha olib tashlanadi                                |
| 17  | v1.0 belgisi (T-507)                                                          | **a) Redesign relizi, Contabo'da tiklash sinovi va 30 kun barqaror ishdan keyin.** b) Redesign relizi bilan birga                                          |
