# O-01 — Yanvar hisobi sinovi: hisobot (2026-12-19)

**Usul.** Prod zaxirasi (faqat o'qish, ism/telefon anonimlashtirilgan, Telegram id yo'q qilingan) bo'sh test bazaga yuklandi, soat **2027-01-01 00:05 (Asia/Tashkent)** ga surildi; haqiqiy `BillingGeneratorService` va `DebtRemindersService` ishga tushirildi (yanvarning har kuni ertalab 09:00), ota-ona ekrani (`GET /api/guardian/home`) chaqirildi. Prod'ga hech narsa yozilmadi, haqiqiy xabar yuborilmadi (bildirishnomalar `queued` holatida qoldi).

## Natija

| Ko'rsatkich                                          | Qiymat                                                                                                      |
| ---------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Yuklandi                                             | 123 o'quvchi, 121 yozilish, 125 hisob                                                                       |
| 1-yanvarda yaratilgan hisob                          | **93 ta**, jami **55 800 000 soʻm** (har biri 600 000, muddat 15.01.2027)                                   |
| Qayta ishga tushirish (idempotentlik)                | 0 ta yangi hisob — xavfsiz                                                                                  |
| Faol yozilishi bor, lekin hisobsiz                   | 0                                                                                                           |
| Arxivlangan o'quvchiga hisob                         | 0                                                                                                           |
| Oldindan to'lagan (avans) → hisob darrov «toʻlangan» | 16 ta                                                                                                       |
| Ochiq (qarz) hisoblar                                | 77 ta = 46 200 000 soʻm                                                                                     |
| Eslatma kunlari                                      | 12, 15, 18, 22, 29-yanvar (muddatdan −3, 0, +3, +7, haftalik); har kuni qayta ishga tushirish 0 ta dublikat |
| Eslatma oladigan oila                                | 27 (har biriga 5 ta xabar)                                                                                  |

Direktor kutgani (93 hisob × 600 000) bilan hisob mos keladi; guruhlar bo'yicha: Guruh 3 — 51, Guruh 4 — 42.

## Topilgan farqlar

1. **Eslatma matnida «soʻm soʻm» ikki marta** («600 000 soʻm soʻm») — 120 oilaga ketadigan matnda. **Tuzatildi** shu PR'da (qizil test → yashil).
2. **Eslatmaga yetadigan oila kam:** qarzi bor 77 o'quvchidan faqat 27 tasining ota-onasi botga ulangan (qolgan 50 tasida Telegram yo'q — prod'dagi 117 ota-onadan 30 tasida `user_id`). Kod xato emas, lekin 50 oilaga eslatma **umuman bormaydi**. Direktorga: ota-onalarni botga ulash kerak yoki qo'ng'iroq/SMS yo'li (qaror kerak).
3. **Oʻquvchi 10056:** dekabr hisobi (600 000) hisobdan chiqarilmagan, yanvar bilan jami qarz 1 200 000. Qolgan 76 oilada dekabr qarzi 0. Direktor bilan tekshirish kerak (qasddan qoldirilganmi).
4. **Ko'p farzandli ota-ona** bitta xabar oladi: matnda eng eski hisobning farzandi nomlanadi, summa esa hamma farzand jami. Kuzatuv: matnni «jami qarz» ko'rinishiga keltirish alohida vazifa (xavfsiz, yangi PR'siz qoldirildi).
5. Ota-ona ekrani (qarz 600 000, muddat 15.01.2027) to'g'ri chiqdi.

## Tavsiya

Eslatmalar yoqilgan holda qoldirish mumkin (QUESTIONS #7 a): hisob soni/summasi mos, dublikat yo'q, matn tuzatildi. 2-band (50 oila) 1-yanvardan oldin hal qilinishi kerak.
