# Test tizimi auditi (2026-12-18) — ustoz → o'quvchi → natija

Sabab: egasi so'radi — «test yaratish, o'quvchilarga ishlatish, tayyor testni import qilish». Prod'da onlayn test urinishlari 0.
Manba: kod, int/oqim testlari, `docs/09-tasks.md` (T-270…T-279, T-302, T-311). Namuna olingan loyihalar: skdmath (`packages/shared/src/question-csv.ts`, `question-word.ts`) va Ona tili.

| #   | Imkoniyat                                            | Holat (audit paytida) | Izoh                                                                                                     |
| --- | ---------------------------------------------------- | --------------------- | -------------------------------------------------------------------------------------------------------- |
| 1   | Ustoz Mini App'da onlayn test yaratadi               | ✅ ishlaydi (MT-12)   | nom + savollar soni; savol **matni yo'q** — savollar PDF/rasm fayl, ustoz faqat kalit (`abcd…`) kiritadi |
| 2   | Savol matni, variantlar, to'g'ri javob, ball ilovada | ❌ yo'q               | har savol uchun alohida ball ham yo'q (faqat bo'lim)                                                     |
| 3   | Rasmli savol                                         | 🟨 yarim              | butun test uchun bitta fayl (`test_paper`); savol bo'yicha rasm yo'q                                     |
| 4   | Vaqt chegarasi, yopilish vaqti                       | ✅                    | `settings.timeLimitMin / closesAt`                                                                       |
| 5   | Guruhga biriktirish                                  | ✅ (bitta guruh)      | test guruhga tegishli; bir nechta guruhga bir vaqtda — yo'q                                              |
| 6   | Tanlangan o'quvchilarga biriktirish                  | ❌ yo'q               | test kuni guruhda bo'lganlar ko'radi                                                                     |
| 7   | O'quvchiga bot xabari                                | ✅                    | `OnlineTestOpened` + muddat eslatmasi (T-276)                                                            |
| 8   | O'quvchi ochiq testlarni ko'radi, yechadi            | ✅                    | M-STU-06/07, avtosaqlash, offline navbat; lekin faqat javoblar varag'i + fayl                            |
| 9   | O'quvchi natijasi, javoblar tahlili                  | ✅                    | M-STU-08, `reveal` siyosati                                                                              |
| 10  | Ustoz natijani ko'radi: savol bo'yicha xato tahlili  | ✅                    | MT-14 «Eng qiyin 5 savol», Excel eksport                                                                 |
| 11  | Ustoz natijasi: guruh bo'yicha o'quvchilar ro'yxati  | 🟨 yarim              | topshirganlar ro'yxati va o'rtacha ekranda yo'q (T-274 «qolgani»)                                        |
| 12  | Import: natijalar Excel'dan (ball)                   | ✅                    | T-302 (MT-08), qog'oz javoblar Excel (T-279)                                                             |
| 13  | Import: **tayyor testni** (savollar) Excel/CSV'dan   | ❌ yo'q               | → bu ish                                                                                                 |
| 14  | Import: Word (.docx)                                 | ❌ yo'q               | → bu ish                                                                                                 |
| 15  | Shablon yuklab olish                                 | 🟨                    | natija/javob shablonlari bor, savollar shabloni yo'q                                                     |
| 16  | Bo'limli test UI, DTM bloklar, yozma javob           | ❌                    | T-280/T-302 qolgani — bu ishga kirmaydi                                                                  |

## Namunadan olingan g'oyalar

- skdmath `question-csv.ts`: sarlavha nomlari bo'yicha ustun topish (tartib erkin), qator raqamli xatolar, xato qator qolganlarni to'xtatmaydi, 300 savol chegarasi → LG: `parseQuestionTable`, 200 savol.
- skdmath `question-word.ts`: «1.» savol, «A)» variantlar (bir qatorda bir nechta), «Javob:» qatori; pandoc kerak → LG'da pandoc yo'q, `.docx` (zip → `word/document.xml`) o'zi o'qiladi.
- skdmath/Ona tili: oldindan ko'rish → xatolarni ko'rsatish → keyin saqlash; shablonni botga yuborish (LG'da mavjud T-154 yo'li).
- LG'ga moslash: to'g'ri javob `test_answer_keys`ga (baholash dvigateli o'zgarmadi), ball ketma-ket bir xil ballli bo'limlarga aylanadi.
