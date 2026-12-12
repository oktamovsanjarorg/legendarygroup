# ADR 0012 — Xabarlar: har odam bilan bitta yozishma (Sherzod modeli)

- **Holat:** Qabul qilingan · 2026-12-12 (egasi: «sherzodabduxalimov loyihasidek xabarlar boʻlimini yarat»)
- **Almashtiradi:** FR-RPT-7 «Murojaat» (tickets, T-138) — UI'da; API contract bosqichigacha oʻqish uchun qoladi

## Kontekst

Murojaat (ticket) mavzu, holat, ustuvorlik, masʼul bilan ishlaydi — bu yordam xizmati modeli. Markazda esa
ota-ona va oʻquvchi **botga oddiy yozadi**: hozir bot erkin matnga «tushunmadim, ilovani oching» deydi, rasm
kelsa — «chekni ilovadan yuboring». Xabar yoʻqoladi. Sherzod loyihasida bitta uzluksiz yozishma + xodimga
karta + Telegram Reply bilan javob ishlayapti va ishlatilyapti.

## Qaror

1. **Model.** Suhbat egasi — foydalanuvchi (`users.id`: ota-ona yoki oʻquvchi). `chat_threads` (egasi boʻyicha bitta
   qator: oxirgi vaqt, **javob kutilyapti** `waiting_since`, muammo) va `chat_messages` — **oʻzgarmaydi**
   (UPDATE/DELETE yoʻq, `forbid_mutation()`): yoʻnalish `in|out`, muallif, matn, media (Telegram `file_id`),
   kanal (`bot|app|web`), Telegram xabar ID'si. «Javob berildi» — xabarni emas, `chat_threads` holatini oʻzgartiradi.
2. **Kirish kanallari.** Bot: roʻyxatdan oʻtgan ota-ona/oʻquvchining boshqa ishlovchilar olmagan har xabari
   (matn, rasm, ovoz, video, fayl, audio) → `POST /internal/chat/inbox`. Stiker va h.k. — «qoʻllab-quvvatlanmaydi».
   Mini App: `POST /chat/me/messages`. Javob — `chat_reply` bildirishnomasi (majburiy turi) navbat orqali.
3. **Xodimga karta.** `chat_message` bildirishnomasi: rahbarlar (`chat.handle`) + bolaning hozirgi guruhlaridagi
   asosiy ustoz(lar). Worker Telegram qaytargan `message_id` ni `notifications.telegram_message_id` ga yozadi.
   Xodim kartaga **Reply** qilsa — bot `replyTo` bilan inbox'ga yuboradi, API kartani topib suhbatga javob yozadi.
   Bir soatda 30 dan ortiq xabar — saqlanadi, karta yuborilmaydi (spam).
4. **Ruxsatlar.** `chat.handle` — Director, Admin (hamma suhbat). `chat.handle_own` — Ustoz: faqat hozirgi
   guruhlaridagi oʻquvchilar va ularning ota-onalari (scope service'da). `chat.write` — ota-ona, oʻquvchi (faqat oʻzi).
   Begona suhbat — 404.
5. **Vaqt chizigʻi.** Xodim suhbatida: yozishma + shu odamga yuborilgan `notifications` («🤖», yetmagani — «⚠️»).
   Yozilmaydi — oʻqiladi (`notifications` allaqachon jurnal). Ota-ona/oʻquvchi faqat yozishmani koʻradi.
6. **Media.** Faylning oʻzi saqlanmaydi: Telegram `file_id` saqlanadi, `GET /chat/media/:id` Telegram'dan oqim
   bilan beradi (≤ 20 MB). Xodimning Telegram'dagi media javobi — `copyMessage`.
7. **Eski murojaatlar** migratsiyada `chat_messages`ga koʻchiriladi (egasi yozgani — `in`, xodimniki — `out`).

## Oqibatlar

- Botning «tushunmadim» javobi faqat roʻyxatdan oʻtmaganlarga qoladi; rasm endi yozishmaga tushadi (ota-onaga
  «Chek boʻlsa — ilovadagi «Toʻlash» orqali yuboring» eslatmasi bilan).
- Audit: xodim javobi va «javob shart emas» — `chat.reply`, `chat.handled`. Kiruvchi xabar auditga yozilmaydi
  (u foydalanuvchi maʼlumoti, `chat_messages`ning oʻzi jurnal).
- Xavf: Telegram `file_id` boshqa bot tokeni bilan ishlamaydi — token almashsa eski media ochilmaydi (qabul qilindi).
