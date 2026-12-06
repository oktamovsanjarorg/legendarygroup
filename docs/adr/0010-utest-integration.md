# ADR 0010 — Testlar utest bilan birga: utest o'tkazadi, LG natijani oladi

- **Holat:** Qabul qilingan · 2026-12-05 (egasi: «ikkalasini bogʻlab birga ishlaydigan qilib ber»)
- **Bog'liq:** T-197, T-198, Q-128 · utest tomoni: utest `ADR-104` (hamkor API)

## Kontekst

utest (egasining boshqa loyihasi, prodda) — Telegram Mini App test platformasi: ustoz PDF/rasm +
javoblar kalitini kiritadi, o'quvchi telefonda topshiradi, tizim avtomatik baholaydi (DTM 189,
Rasch/Milliy sertifikat, ko'chirmachilikni aniqlash, kalit tuzatilsa qayta baholash). LG'da test
natijasi faqat qo'lda yoki Excel orqali kiritiladi (FR-GRD-3/4). Egasi utest imkoniyatini LG'da ham
xohlaydi va ikki tizimni ko'chirish emas, **bog'lash**ni tanladi.

## Qaror

- **Test utest'da yaratiladi va o'tkaziladi** (fayl, kalit, taymer, baholash — utest'niki).
- **LG'da ustoz utest testini guruhga ulaydi** (test kodi bilan) → LG testi `source = 'utest'`
  yaratiladi: nomi, maks. ball, bo'limlar utest'dan. Faqat o'zining utest testi: LG so'rovni
  ustozning Telegram ID'si bilan yuboradi, utest test egasi shu odam bo'lmasa 404 beradi.
- **Natijalar LG'ga tortiladi** (pull): ustoz «Natijalarni yangilash» tugmasi va 15 daqiqalik
  cron (`tests.utest-sync`). O'quvchi Telegram ID bo'yicha topiladi — `students.user_id →
users.telegram_id` (o'quvchi Mini App'ga ulangan bo'lishi kerak, Q-90). So'ng hammasi mavjud
  oqim: ko'rib chiqish → e'lon → ota-onaga xabar (FR-GRD-6), o'quvchi kartochkasi, oylik hisobot.
- **Shartnoma:** `GET {UTEST_API_URL}/partner/v1/tests/:code/results`, `Authorization: Bearer
UTEST_API_KEY`, `X-Teacher-Telegram-Id`. Javob Zod bilan tekshiriladi (`version: 1`).
- **O'quvchiga havola** (T-199): ulanganda bot orqali o'quvchining o'ziga «Testni ochish» tugmasi bilan.
- **Env:** `UTEST_API_URL`, `UTEST_API_KEY` — ikkalasi bo'lsa yoqiq, bo'lmasa 503
  `UTEST_DISABLED` (yashirin standart yo'q, AI yordamchidagi kabi — Q-119).

## Rad etildi

- _utest yadrosini LG'ga ko'chirish_ — egasi bog'lashni tanladi; ~11k qator ikki joyda yashardi.
- _Webhook (utest yuboradi)_ — navbat/qayta urinish kerak bo'lardi; pull idempotent va cron bilan sodda.
- _Bitta bot / SSO_ — ikki tizimning o'z boti va o'quvchisi bor; Telegram ID ikkalasida bir xil,
  shuning uchun moslik shu bilan.
- _Ism bo'yicha moslash_ — utest ismi foydalanuvchi kiritgan; xato o'quvchiga ball yozilardi.

## Oqibatlar

- utest ishlamasa LG ishlayveradi: ulash/sinxron 502 `UTEST_UNAVAILABLE`, qo'lda va Excel oqimi
  o'zgarmaydi.
- Kasr ball (DTM 3.1) LG'da butun songa yaxlitlanadi (BR-34 o'zgarmaydi) — Q-128.
