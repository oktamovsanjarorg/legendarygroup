# ADR 0015 — Joy (filial) va fan: guruh belgisi, alohida hisob emas

- **Holat:** Qabul qilingan · 2026-12-18 (Sanjar yo'nalishi; texnik qaror — Claude)
- **Bog'liq:** T-520…T-522, BR-49, BR-50, Q-141

## Kontekst

Markaz ikki joyda ishlaydi: Chelak (hamma fan) va shahar. Egasi tushumni joy, fan, o'qituvchi va
guruh bo'yicha ajratib ko'rmoqchi; «Chelak kimyo» va «shahar kimyo» — har xil qator.

DB'da `branches` va deyarli hamma jadvalda `branch_id` bor, lekin u amalda **markaz (tenant)** belgisi:
bitta qator, API hamma joyda `DEFAULT_BRANCH_ID` bilan filtrlaydi.

## Qaror

1. `groups.place` va `groups.subject` — ixtiyoriy matn. Server yozuvni mavjudiga moslaydi
   (katta-kichik harf, apostrof), ro'yxat shu guruhlardan yig'iladi.
2. **`branch_id` ga tegilmaydi.** O'quvchining bitta oylik hisobi (`invoices`: o'quvchi + oy — bitta)
   ikki joydagi guruhni ham qamraydi, demak to'lov yoki hisob bitta filialga tegishli bo'la olmaydi.
   Guruhni boshqa `branch_id` ga o'tkazish esa uni dashboard, hisobot va prognozlardan yo'qotardi.
3. Pul joyga **guruh orqali** bog'lanadi: to'lov → taqsimot → hisob qatori → guruh → joy/fan (BR-49).
4. Fan kursdan alohida: kurs — narx va davomiylik shabloni, bitta fan bir nechta kursda bo'lishi mumkin.

## Oqibatlar

- (+) Hisob-faktura, ledger va yanvar hisobi mantig'i o'zgarmaydi; migratsiya — ikkita `null` ustun.
- (+) O'chirish xavfsiz: belgi noto'g'ri bo'lsa, tahrirlansa hisobot o'sha zahoti to'g'rilanadi.
- (−) Joy nomini almashtirish — har guruhda alohida. Xarajat ham joyga bo'linadigan bo'lsa,
  `places` jadvaliga o'tiladi (expand/contract).
