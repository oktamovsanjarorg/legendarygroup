# Dizayn tizimi

> Manba: [mockups/ds.css](mockups/ds.css). R-01 da `packages/ui-core` tokenlari va `packages/ui-tg` komponentlariga o'tadi; shundan keyin `docs/ux/design-system.md` yangilanadi.

## G'oya

Markaz shiori: "Zulmatdan yorug'lik sari". Ilova shuni so'zma-so'z ko'rsatadi: **har dars bitta nur**.

| Belgi                  | Davomat             | Test     |
| ---------------------- | ------------------- | -------- |
| To'la sariq doira      | keldi               | to'g'ri  |
| Yarmi to'la doira      | kechikdi            | —        |
| Ichi bo'sh qizil halqa | kelmadi             | xato     |
| Kichik kulrang nuqta   | dars hali bo'lmagan | javobsiz |

Holat rangdan tashqari shakl bilan ham farqlanadi (rang ajratmaydigan odam uchun). Tasma yonida doim so'z bilan xulosa turadi: "9 darsdan 7 tasiga keldi". Foiz faqat taqqoslash kerak joyda (guruhlar, statistika).

Ikkinchi belgi: **tun bloki**. To'q ko'k-qora blok, ichida yirik serif matn. Har sahifada ko'pi bilan bitta va u o'sha odamning hozirgi eng muhim savoliga javob beradi: "Dars 14:00 da", "Darsga kelmadi", "IELTS 6.0 da davomat olinmagan". Muhim gap bo'lmasa, tun bloki yo'q.

Qolgan hamma narsa sokin: oq sahifa, ingichka chiziqlar, bitta asosiy tugma. Rangli ikonka kataklari, gradient, soya va emoji yo'q. To'liq tun ekrani faqat bitta: birinchi kirish.

## Rang

| Token     | Qiymat    | Qayerda                                            | Kontrast  |
| --------- | --------- | -------------------------------------------------- | --------- |
| `tun`     | `#131A2E` | matn, asosiy tugma, tun bloki, MainButton          | oqda 17,3 |
| `nur`     | `#F4B740` | nur belgisi, tun ustidagi tugma, faol tab chizig'i | tunda 9,6 |
| `qogoz`   | `#FFFFFF` | sahifa foni                                        |           |
| `zamin`   | `#F1F2F5` | qidiruv maydoni, kompyuterda atrof                 |           |
| `kulrang` | `#5A6274` | ikkinchi matn                                      | oqda 6,1  |
| `chiziq`  | `#E3E6EC` | qator chiziqlari                                   |           |
| `kok`     | `#2446C4` | havola                                             | oqda 7,6  |
| `qizil`   | `#BF3327` | qarz, kelmadi, xato                                | oqda 5,6  |
| `yashil`  | `#1B7A4B` | faqat "to'landi", "ulangan"                        | oqda 5,3  |

`nur` hech qachon matn rangi emas (oqda kontrasti past): faqat shakl va tugma foni, ustidagi yozuv `tun` (9,6). Mavjud token nomlari (`primary`, `text`, `surface`…) saqlanadi va shu qiymatlarga bog'lanadi; yangi tokenlar: `night`, `light`, `lightEdge`. Mini App doim yorug' (Q-123) qoladi.

## Shrift

| Oila                    | Vazifa                                 | Hajm    |
| ----------------------- | -------------------------------------- | ------- |
| **Source Serif 4**, 600 | sahifa nomi, bo'lim nomi, yirik sonlar | 21,5 KB |
| **Onest**, 400–700      | qolgan hamma matn                      | 33,8 KB |

Ikkalasi OFL litsenziyali, repoda saqlanadi (tashqi so'rov yo'q). Ikkalasida ham `ʻ` (U+02BB) va `ʼ` (U+02BC) bor: brauzerda tekshirilgan. Serif logodagi LA harflariga mos; sonlari bir xil kenglikda, summalar ustunda tekis turadi. Narxi: birinchi ochilishda +55 KB, keyin keshda.

| Vazifa                   | O'lcham | Qalinlik  |
| ------------------------ | ------- | --------- |
| Yirik son (tun bloki)    | 42      | serif 600 |
| Tun bloki sarlavhasi     | 30      | serif 600 |
| Sahifa nomi              | 28      | serif 600 |
| Bo'lim nomi              | 19      | serif 600 |
| Asosiy matn              | 16      | 400–500   |
| Ikkinchi matn            | 14      | 400       |
| Pastki menyu, eng kichik | 12–13   | 500       |

Bosh harflar bilan yozilgan sarlavha ("QABUL") ishlatilmaydi.

## Joylashuv

- Sahifa oq, chetdan 20 px. Bo'limlar orasida 26 px bo'shliq; karta va ramka yo'q. Ro'yxat qatorlari ingichka chiziq bilan ajraladi.
- Bitta konteyner turi: tun bloki (burchagi 22 px). Tugma 14 px, maydon 10 px.
- Asosiy amal Telegram MainButton'da (`tun` rangida). Tun bloki ichidagi amal `nur` rangida. Qisqa amal va kam ishlatiladigan menyu pastdan chiqadigan oynada.
- Bosiladigan joy kamida 44 px, qator 58–60 px.
- Kompyuterda (maketlar 1440 px): tun rangli yon panel (232 px), kontent 2–3 ustun. Ro'yxat va tafsilot yonma-yon (`komp-01`, `komp-03`); telefonda ikki ekran bo'lgan narsa bitta. Dars jadvalida klaviatura bilan ishlash (`komp-02`). Telegram Desktop tor oynasida (384–600 px) telefon ko'rinishi.

## Komponentlar (`packages/ui-tg`)

| Komponent                                                                 | Holati               | Izoh                                                            |
| ------------------------------------------------------------------------- | -------------------- | --------------------------------------------------------------- |
| `Hero`                                                                    | yangi                | tun bloki: yorliq, sarlavha, izoh, ixtiyoriy tugma, juft sonlar |
| `NurStrip`                                                                | yangi                | nur tasmasi: `tun` va `oq` fonda, oddiy va kichik o'lcham       |
| `Bars`, `Meter`                                                           | yangi                | ustunli grafik va chiziqli o'lchagich (kutubxonasiz, CSS)       |
| `Segment`, `Chips`, `Sheet`                                               | yangi                | tagiga chizilgan tablar; filtr; pastki oyna                     |
| `Tag`                                                                     | `StatusChip` o'rniga | faqat e'tibor kerak bo'lsa; ikonkasiz                           |
| `List`, `ListItem`, `Section`                                             | yangilanadi          | kartasiz qatorlar, serif bo'lim nomi                            |
| `AttendanceRow`                                                           | yangilanadi          | ism, baho katagi, holat belgisi (58 px)                         |
| `TabBar`, `NavDrawer`, `SideNav`                                          | yangilanadi          | faol band: `nur` chizig'i; yon panel tun rangida                |
| `Field`, `MoneyInput`, `SearchField`                                      | yangilanadi          | summa serifda, yirik                                            |
| `EmptyState`, `ErrorState`, `Skeleton`, `OfflineBanner`, `ForbiddenState` | yangilanadi          | rasm va ikonkasiz, matn + bitta amal                            |
| `ActionTile`, `KpiTile`, `IconTone`                                       | olib tashlanadi      | rangli kataklar va bo'sh ko'rsatkich kartalari (R-17)           |

Ikonkalar Lucide qoladi, faqat pastki menyu, yon panel va amal tugmalarida. Har komponent avval Storybook'da (CLAUDE.md "UI").

## Matn

- Tugma nima bo'lishini aytadi: "650 000 so'm qabul qilish", "Saqlash: 12 dan 10 tasi keldi, 3 ta baho".
- Birinchi qator mazmunning o'zi: "Madina bugun darsga kelmadi", "Dekabr to'lovi: 650 000 so'm".
- Belgi faqat e'tibor kerak bo'lsa. Hammasi joyida bo'lsa, belgi yo'q.
- Foiz o'rniga sanoq: "9 darsdan 7 tasi". Sana so'z bilan: "20-dekabrgacha", "12 kun o'tdi".
- Bo'sh ekranda nima qachon chiqishi va hozir nima qilish mumkinligi yoziladi.
- Nom bitta: "Legendary Academy" (1-qaror tasdiqlansa).
- Ota-onaga guruhdagi o'rin ko'rsatilmaydi (Q-42, Sanjar 2026-12-18): faqat o'z natijasi va guruh o'rtachasiga nisbatan farq. O'quvchi o'z o'rnini ko'radi.
- Rasmiy imlo: `oʻ`, `gʻ` (U+02BB), tutuq `ʼ` (U+02BC); matnlar `packages/i18n` da.
