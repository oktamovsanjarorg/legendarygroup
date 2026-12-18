# Oqimlar: hozir, muammo, yangi

> Hozirgi ekranlar: [hozir/](hozir/) (staging 2026-12-18 va Storybook). Yangi ekranlar: [mockups/](mockups/index.html).
> Sonlar prod'dan, faqat agregat ([ARCHITECTURE.md](ARCHITECTURE.md) §2).

## 1. O'quvchi (eng faol rol: 14 kunda 233 kirish)

| Qadam     | Hozir                                                                                       | Muammo                                                                    | Yangi                                                                                                                   | Maket      |
| --------- | ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- | ---------- |
| Kirish    | Botda 3 xabar: ism, raqam, kutish                                                           | Kutish holatida nima bo'lishi aytilmaydi                                  | Bitta ekran, ikki maydon; kutishda kim tasdiqlashi va qachon                                                            | `ilova-01` |
| Bugun     | "Ochiq testlar", bugungi dars, oxirgi natija, bu hafta ([rasm](hozir/11-oquvchi-bugun.png)) | Prodda test yo'q: birinchi blok doim bo'sh. Davomat va o'rin boshqa tabda | Tun bloki: dars qachon, shu oy nechta darsga kelgani (nur tasmasi), guruhdagi o'rni. Test bo'lsa, tun blokiga u chiqadi | `ilova-02` |
| Natijalar | O'rin, uchta o'rtacha, ro'yxatlar                                                           | Davomat foizda; qaysi darsga kelmagani ko'rinmaydi                        | Har oy bir qator nur; nurni bosganda o'sha dars (baho, izoh)                                                            | `ilova-03` |
| Test      | Ro'yxat, javoblar varag'i, natija (T-264)                                                   | Ishlaydi; ko'rinish boshqa ekranlardan uzilgan                            | O'sha mantiq; savollar ham nur tasmasida, xato javoblar ro'yxati                                                        | `ilova-04` |
| Profil    | Guruh, ota-onalar, emoji tugma, xabar sozlamalari                                           | Uzun tushuntirish matni doim ko'rinadi                                    | Ulanmagan ota-ona yonida "Taklif qilish"; tushuntirish amal paytida                                                     | `ilova-05` |

## 2. Ota-ona (27 kishidan 26 tasi 7 kunda kirgan)

| Qadam        | Hozir                                                                                           | Muammo                                                                             | Yangi                                                                                 | Maket      |
| ------------ | ----------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- | ---------- |
| Asosiy       | "Diqqat" kartasi, bugungi dars, baholar, qizil qarz bloki ([rasm](hozir/09-ota-ona-asosiy.png)) | Qarz ikki marta; "Diqqat" sariq, qarz qizil, tugma ko'k: uch xil urg'u bir ekranda | Tun bloki bitta javob beradi: darsdami, kelmadimi. Qarz bir marta, "To'lov" bo'limida | `ilova-06` |
| Ikki farzand | Tepada almashtirgich                                                                            | Ikkalasini birga ko'rib bo'lmaydi                                                  | "Ikkalasi" ko'rinishi: har bola bir qatorda                                           | `ilova-06` |
| Natijalar    | Rangli doiralar, chiziqli grafik ([rasm](hozir/10-ota-ona-natijalar.png))                       | Doira ichidagi son sana ekanini tushuntirish matni aytadi; grafik 4 nuqtadan       | Oyma-oy nur tasmasi, ustunli baholar, ustoz izohlari                                  | `ilova-07` |
| To'lov       | Balans, hisoblar, tarix; to'lov formasi                                                         | Prodda 0 ta chek yuborilgan: oqim sinalmagan. Karta va chek bir-biridan uzoq       | Tun blokida summa va muddat; to'lashda summa, karta, chek bitta ekranda               | `ilova-08` |
| Kela olmaydi | Alohida sahifa                                                                                  | Prodda 0 marta ishlatilgan                                                         | Pastki oyna, yaqin darslar tayyor tanlov                                              | `ilova-09` |
| Yozishma     | Telegram ko'rinishi (T-257)                                                                     | Yo'q                                                                               | Tuzilish o'zgarmaydi, rang va shrift yangi tizimdan                                   | `ilova-09` |

## 3. Direktor va ma'mur

| Qadam            | Hozir                                                                                                                 | Muammo                                                                                       | Yangi                                                                                                      | Maket                  |
| ---------------- | --------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- | ---------------------- |
| Bugun            | Yashil "Hammasi joyida", 6 rangli katak, "Qabul" ro'yxati, 3 ko'rsatkich, 2 KPI ([rasm](hozir/01-direktor-bugun.png)) | Ikki ekran uzunligi; bo'sh kartalar; davomat (direktorning asosiy ishi) oltita katakdan biri | Tun bloki: hozir eng shoshilinch ish va bitta tugma. Keyin kutayotgan ishlar, bugungi darslar, kun sonlari | `panel-01`, `panel-02` |
| ☰ menyu         | 30 ga yaqin band, 6 bo'lim, rangli kataklar ([rasm](hozir/02-direktor-menyu.png))                                     | Ko'p band prodda ishlatilmagan; rang ma'no bermaydi                                          | 7 kundalik + 4 kam kerakli; qolgani "Barcha bo'limlar"da qidiruv bilan                                     | `panel-09`             |
| Davomat          | Dars ro'yxati: har qatorda belgi va ikki havola ([rasm](hozir/07-dars-davomat.png))                                   | Qator 90–135 px; 20 kishi 4–5 ekran                                                          | Qator 58 px: ism, baho katagi, holat. Saqlangach xulosa tun blokida. Mantiq o'zgarmaydi                    | `panel-03`             |
| Oylik davomat    | Alohida «Oylik davomat» ekrani                                                                                        | Davomat har ekranda boshqacha chiziladi                                                      | Har o'quvchi bir qator nur; ketma-ket kelmaganlar alohida aytiladi                                         | `panel-03`             |
| O'quvchilar      | Qidiruv, 3 filtr, har qatorda 3 belgi ([rasm](hozir/03-oquvchilar.png))                                               | Hamma qator qizil-sariq; ID va telefon ro'yxatda kerak emas                                  | Belgi faqat muammo bo'lsa; filtr chiplarida son ("Qarzdor, 5", "Ota-onasiz, 18")                           | `panel-04`             |
| Yangi so'rov     | "Qabul" → ro'yxat → so'rov → guruh tanlash                                                                            | 33 ta tasdiq uchun 3 ekran                                                                   | Tugmalar qatorning o'zida; bazadagi mos raqam ko'rsatiladi                                                 | `panel-04`             |
| O'quvchi kartasi | 11 qator, 4 izoh matni ([rasm](hozir/05-oquvchi-kartasi.png))                                                         | Eng ko'p kerak bo'ladigan amal (to'lov) boshqa qatorlar bilan bir xil                        | Qarz va to'lov tugmasi tun blokida; qolgani 4 bo'lim; kam amallar pastki oynada                            | `panel-05`             |
| To'lov           | Summa, 4 usul, davr                                                                                                   | Ishlaydi. Prodda faqat naqd                                                                  | "Naqd" tanlangan holda ochiladi; tugma summani aytadi; keyin chek va "Yana to'lov"                         | `panel-06`             |
| Qarzdorlar       | Ro'yxat, "Kritik" belgisi                                                                                             | "Kritik" nimani anglatishi noaniq                                                            | Necha kun o'tgani; "Eslatish" qatorda                                                                      | `panel-06`             |
| Guruh            | 7 katak, 6 qatorli jadval, keyin o'quvchilar ([rasm](hozir/04-guruh.png))                                             | O'quvchilar ro'yxati ikkinchi ekranda                                                        | Tun bloki (keyingi dars, davomat, baho) va 4 bo'lim: O'quvchilar, Davomat, Testlar, Sozlash                | `panel-07`             |
| Statistika       | "Moliya" tabi: 4 son; "Natijalar": jadval                                                                             | Grafik yo'q (polish 6-band, egasi: "eng kerakli"). "Moliya" prodda bo'sh                     | Tushum, davomat, o'quvchilar soni, qarz: grafik bilan, telefonda va kompyuterda                            | `panel-08`             |

## 4. Ustoz (4 kishi, 14 kunda 13 kirish)

| Qadam   | Hozir                                                                           | Muammo                                                         | Yangi                                                       | Maket      |
| ------- | ------------------------------------------------------------------------------- | -------------------------------------------------------------- | ----------------------------------------------------------- | ---------- |
| Bugun   | Darslar ro'yxati, ko'rsatkichlar                                                | Ustozlar davomat olmaydi (0 marta): kirish uzun yoki odat yo'q | Tun blokida hozirgi dars va bitta tugma "Davomat va baho"   | `panel-01` |
| Guruh   | 5 ta tugma, ro'yxatda "Davomat 100%" belgisi ([rasm](hozir/08-ustoz-guruh.png)) | Hamma qatorda bir xil yashil belgi                             | Xodimdagi guruh sahifasi bilan bitta karkas                 | `panel-07` |
| Testlar | Onlayn, qog'oz, savol-javob uch tugma ortida                                    | Bir joydan ko'rinmaydi                                         | Bitta ro'yxat, tur bo'yicha filtr; yaratish 3 qadam; tahlil | `panel-10` |

Ustozlar nega davomat olmayotganini dizayn hal qilmaydi: bu markaz ichidagi tartib. Yangi "Bugun" faqat yo'lni bir bosishga qisqartiradi.

## 5. Bot

| Xabar             | Hozir                                                                   | Muammo                                                     | Yangi                                                         |
| ----------------- | ----------------------------------------------------------------------- | ---------------------------------------------------------- | ------------------------------------------------------------- |
| Xodimga vazifa    | "Yangi bog'lanish so'rovi. … Ilovada «Bog'lanish so'rovlari»ni oching." | 200 ta shunday xabar ketgan; yo'l matnda, tugmada emas     | Birinchi qator to'liq gap; qaror tugmalari xabarning o'zida   |
| Ota-onaga         | Emoji sarlavha, keyin matn                                              | Sarlavha umumiy ("📊 Yangi baho"), mazmun ikkinchi qatorda | Birinchi qator mazmunning o'zi: "Madinaga 2 ta baho qo'yildi" |
| Birinchi kirish   | "Legendary Group o'quv markaziga xush kelibsiz!" + uzun matn            | Nom ilova va domendan farq qiladi                          | Bitta nom, ikki gap, bitta tugma                              |
| Tushunarsiz xabar | "Barcha ma'lumotlar ilova ichida…"                                      | Keyingi qadam yo'q                                         | Ikki aniq tugma: "To'lash", "Markazga yozish"                 |

Maket: `bot-01`. Yangi xabar turi ("Kun yakuni") faqat Sanjar tasdiqlasa ([PLAN.md](PLAN.md), 5-qaror).

## 6. Sayt

Hozir ([rasm](hozir/12-sayt.png)): logotip va shiorsiz, ko'k tugmali umumiy sahifa. Yangi (`sayt-01`): birinchi ekran tun rangida, logotip, shior, nur tasmasi; pastda kurslar, ota-ona nimani ko'rishi va ariza.
