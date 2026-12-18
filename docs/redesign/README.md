# LG: to'liq reja (2026-12)

Holat: **taklif**. Sanjar bilan maslahatdan keyin boshlanadi; ilova kodi o'zgarmagan.

## Xulosa (1 sahifa)

Tizim ishlaydi va sog'lom: prod `healthy`, zaxira har kuni tushadi, kod qoidalari ushlangan. Lekin uchta narsa redesign'dan oldin turadi: yanvar hisobi, ulanmagan ota-onalar va ko'rinmay yurgan xatolar.

**Eng muhim 5 ta ish**

1. **Yanvar hisobini sinash (O-01, D-01a).** Dekabr hisoblari hisobdan chiqarilgan; 1-yanvarda tizim birinchi marta 120 dan ortiq haqiqiy hisob yaratadi va ota-onalarga qarz eslatmasi yuboradi. Bu oqim prodda hali to'liq ishlamagan, kodi to'liq tekshirilmagan. 13 kun bor.
2. **Ota-onalarni ulash (F-01).** 123 o'quvchidan 33 tasining ota-onasi botda. Qolgan 90 tasiga "kelmadi" va to'lov xabari bormaydi: tizimning asosiy va'dasi to'rtdan biriga ishlaydi.
3. **Prod xatolari va himoya (B-01…B-03, S-04, S-05).** To'lov formasi 11-dekabrdan beri 500 beradi (7 kunda 16 marta), 3 ta e'lon navbatda qotgan, xato haqida hech kimga xabar kelmaydi, Contabo'da zaxiradan tiklash sinalmagan.
4. **Redesign (R-01…R-17).** "Har dars bitta nur": 32 maket sahifasi, 82 ekran holati, 390 va 1440 px. Avval xodimning kundalik ekranlari (davomat, o'quvchilar, to'lov).
5. **Tekshirilmagan modullar (D-01 b–d).** Oylik, xarajat, kassa, xabar mantig'i hech qachon to'liq ko'rib chiqilmagan; birinchi ishlatishdan oldin tekshiriladi.

**Umumiy hajm:** 45 bo'lak (21 S, 19 M, 5 L), taxminan 85–95 PR, 8 to'lqin. Uch ishchi bilan 4–5 hafta (chama).

**Birinchi to'lqin (0, yanvargacha, redesign'ga bog'liq emas):** O-01 yanvar hisobi sinovi, D-01a billing tekshiruvi, B-01 to'lov formasi xatosi, B-02 soxta Telegram xatosi, B-03 qotgan xabarlar, B-05 sertifikat yangilanishi, S-05 tiklash sinovi. `main` ga, alohida tuzatish relizi bilan.

**Sizdan kerak:** [QUESTIONS.md](QUESTIONS.md) dagi 17 savol. Eng shoshilinchi 7-savol (yanvardan haqiqiy hisob va eslatmalar) va 12-savol (ishchi `redesign` ga o'zi merge qilsinmi).

## Hujjatlar

| Fayl                               | Nima                                                                                      |
| ---------------------------------- | ----------------------------------------------------------------------------------------- |
| [AUDIT.md](AUDIT.md)               | Hozirgi holat: prod sog'ligi va xatolari, foydalanish, staging, backlog, qarz, xavfsizlik |
| [PLAN-FULL.md](PLAN-FULL.md)       | Hamma ish: 45 bo'lak, to'lqinlar, har birida nega, hajm, bog'liqlik, xavf, qabul mezoni   |
| [QUESTIONS.md](QUESTIONS.md)       | Sanjar hal qiladigan 17 savol, har biriga tavsiya                                         |
| [ARCHITECTURE.md](ARCHITECTURE.md) | Tuzilish, prod'dagi haqiqiy foydalanish, UI texnik qarzi, maqsad                          |
| [FLOWS.md](FLOWS.md)               | Har rol bo'yicha oqimlar: hozir, muammo (dalil bilan), yangi                              |
| [DESIGN.md](DESIGN.md)             | Dizayn tizimi: g'oya, rang, shrift, komponent, matn qoidalari                             |
| [PLAN.md](PLAN.md)                 | Redesign bo'laklari R-01…R-17 batafsil, chiqarish tartibi, xavflar                        |
| [mockups/](mockups/index.html)     | 32 sahifa, 82 ekran holati (HTML, 390 va 1440 px). `mockups/index.html` dan ochiladi      |
| [mockups/shots/](mockups/shots/)   | Har maket sahifasining rasmi (PNG)                                                        |
| [hozir/](hozir/)                   | Hozirgi ekranlar: staging (2026-12-18, 390 va 1440 px) va Storybook                       |

Maketlardagi ismlar, summalar, telefonlar va kurs narxlari o'ylab topilgan.

## Redesign bir qarashda

Hozirgi ilova ishlaydi, lekin ko'rinishi umumiy shablon: ko'k `#2563eb`, kulrang fon, tizim shrifti, rangli ikonka kataklari. Markazning o'z belgisi (LA monogrammasi, "Zulmatdan yorug'lik sari" shiori) faqat ochilish ekrani va yon panelda bor.

Yangi dizayn shiorni ishlatadi. **Har dars bitta nur**: kelgan dars yonadi, kelmagan dars bo'sh halqa bo'lib qoladi. Shu "nur tasmasi" o'quvchi, ota-ona va xodimda bir xil ko'rinadi, test javoblarida ham. Har sahifada ko'pi bilan bitta to'q "tun" bloki bor: u o'sha odamning eng muhim savoliga javob beradi.

| Hozir                                                  | Yangi                                                |
| ------------------------------------------------------ | ---------------------------------------------------- |
| ![Hozirgi direktor Bugun](hozir/01-direktor-bugun.png) | ![Yangi Bugun](mockups/shots/panel-01-bugun.png)     |
| ![Hozirgi ota-ona](hozir/09-ota-ona-asosiy.png)        | ![Yangi ota-ona](mockups/shots/ilova-06-ota-ona.png) |

| Hozir, kompyuter                                     | Yangi, kompyuter (1440 px)                                 |
| ---------------------------------------------------- | ---------------------------------------------------------- |
| ![Hozirgi o'quvchilar](hozir/20-oquvchilar-1440.png) | ![Yangi o'quvchilar](mockups/shots/komp-01-oquvchilar.png) |
