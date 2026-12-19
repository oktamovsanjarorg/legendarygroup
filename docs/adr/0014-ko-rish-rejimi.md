# ADR 0014 — Ko'rish rejimi (ega/admin o'quvchi/ota-ona ilovasini haqiqiy ko'radi)

Holat: qabul qilindi (Sanjar, 2026-12-18). Eski variant (2026-12-15: xodimning o'z tokeni + ekran
so'rovlarini almashtirish, himoya faqat klientda) bekor qilindi.

## Qaror

- `POST /api/students/:id/staff-view {view: student|guardian, guardianId?}` — faqat **director/admin**
  (ustoz, ota-ona, o'quvchi — 403; ko'rish tokeni bilan yangisini ochib bo'lmaydi).
- Server **ko'rilayotgan foydalanuvchi nomidan** qisqa muddatli (30 daq, yangilanmaydi) `typ: 'view'`
  token beradi: `sub` — o'quvchi/ota-ona `users.id`, `role` — student/guardian, `act/arole/apv` — xodim.
  Mini App shu token bilan qayta yuklanadi: ekranlar va API javoblari haqiqiy o'quvchi/ota-ona
  bilan bir xil (o'sha scope, o'sha endpoint'lar).
- **Faqat o'qish** — `AccessTokenGuard`: GET/HEAD/OPTIONS'dan boshqa har so'rov — `403 VIEW_READ_ONLY`
  (test topshirish, esse, to'lov, xabar, bot ulash ... hammasi). Klientda ham (`ApiClient.readOnly`).
- Har so'rovda xodim hamon faol director/admin ekani (`permissions_version`) tekshiriladi —
  ruxsati olib tashlansa token darhol o'ladi.
- Audit: `student.staff_view` (kim, qaysi o'quvchi, qaysi foydalanuvchi, qachon, tugash vaqti);
  token auditga tushmaydi. O'quvchi/ota-onaga xabar ketmaydi: o'qilgan belgisi/xabar yozuvchi
  endpoint'lar yo'q (GET'lar yozmaydi), yozuvchilar esa bloklangan.
- Ekranda doimiy «👁 Ko'rish rejimi: <ism>» tasmasi + «Chiqish»; token tugashi bilan o'zi chiqadi.
- Telegramga ulanmagan o'quvchi/ota-onaning ilovasi yo'q — `409 VIEW_NOT_LINKED`.

## Cheklov

Yangi GET endpoint'ga yozuvchi yon ta'sir (masalan «o'qildi» belgisi) qo'shilsa — ko'rish rejimida
o'quvchiga ta'sir qiladi. GET'lar toza (yozmaydigan) bo'lishi shart.
