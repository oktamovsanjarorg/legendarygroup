# Redesign (2026-12)

Holat: **taklif**. Sanjar "bajartir" demaguncha ilova kodi o'zgarmaydi.

| Fayl                               | Nima                                                                                  |
| ---------------------------------- | ------------------------------------------------------------------------------------- |
| [ARCHITECTURE.md](ARCHITECTURE.md) | Hozirgi tuzilish, prod'dagi haqiqiy foydalanish, UI texnik qarzi, maqsad              |
| [FLOWS.md](FLOWS.md)               | Har rol bo'yicha oqimlar: hozir, muammo (dalil bilan), yangi                          |
| [DESIGN.md](DESIGN.md)             | Dizayn tizimi: g'oya, rang, shrift, komponent, matn qoidalari                         |
| [PLAN.md](PLAN.md)                 | Bajarish rejasi: R-01…R-17, model, bog'liqlik, chiqarish, xavflar, qarorlar           |
| [mockups/](mockups/index.html)     | 22 sahifa, 58 ekran holati (HTML). Brauzerda `mockups/index.html` ni oching           |
| [mockups/shots/](mockups/shots/)   | Har maket sahifasining rasmi (PNG)                                                    |
| [hozir/](hozir/)                   | Hozirgi ekranlar rasmi: staging (2026-12-18) va Storybook. FLOWS.md shularga suyanadi |

Maketlardagi ismlar, summalar, telefonlar va kurs narxlari o'ylab topilgan.

## Bir qarashda

Hozirgi ilova ishlaydi, lekin ko'rinishi umumiy shablon: ko'k `#2563eb`, kulrang fon, tizim shrifti, rangli ikonka kataklari. Markazning o'z belgisi (LA monogrammasi, "Zulmatdan yorug'lik sari" shiori) faqat ochilish ekrani va yon panelda bor.

Yangi dizayn shiorni ishlatadi. **Har dars bitta nur**: kelgan dars yonadi, kelmagan dars bo'sh halqa bo'lib qoladi. Shu "nur tasmasi" o'quvchi, ota-ona va xodimda bir xil ko'rinadi, test javoblarida ham. Har sahifada ko'pi bilan bitta to'q "tun" bloki bor: u o'sha odamning eng muhim savoliga javob beradi.

| Hozir                                                  | Yangi                                                |
| ------------------------------------------------------ | ---------------------------------------------------- |
| ![Hozirgi direktor Bugun](hozir/01-direktor-bugun.png) | ![Yangi Bugun](mockups/shots/panel-01-bugun.png)     |
| ![Hozirgi ota-ona](hozir/09-ota-ona-asosiy.png)        | ![Yangi ota-ona](mockups/shots/ilova-06-ota-ona.png) |
