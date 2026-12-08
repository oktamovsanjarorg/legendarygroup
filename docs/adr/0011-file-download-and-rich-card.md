# ADR 0011 — Fayl: Telegram ichida yuklab olish va botga kartochka

- **Holat:** Qabul qilingan · 2026-12-07 (T-213, egasining soʻrovi: «yuklab olish… botga ham yuborsin, xabar ichida kartochka»)
- **Toʻldiradi:** ADR 0008 §5 («Fayl — bot chatiga»)

## Kontekst

ADR 0008 §5 da fayl faqat bot chatiga yuborilardi: Mini App (WebView) yuklab olishi qurilmaga
bogʻliq edi. Endi ikkita yangi imkoniyat bor:

- **`WebApp.downloadFile`** (Bot API 8.0): Telegram oʻzining yuklab olish oynasini ochadi va fayl qurilmaga saqlanadi.
  Talab: HTTPS havola, `Content-Disposition: attachment; filename=…` va
  `Access-Control-Allow-Origin: https://web.telegram.org`.
- **Rich Messages** (`sendRichMessage`, Bot API 10.1–10.3): xabar ichida sarlavha, jadval,
  fayl bloki (`InputRichBlockDocument`) va tugmalar boʻladi. Fayl kartochka boʻlib keladi
  va bitta xabarda PDF, Excel hamda asosiy raqamlar turadi.

## Qaror

1. **Yuklab olish.** `POST /api/results/link` (MS-29 uchun `POST /api/reports/:type/link`, T-215) faylni yaratadi, `files`ga saqlaydi va **tasodifiy
   token** beradi (Redis, 10 daqiqa). `GET /api/downloads/:token` `@Public()`: token — kalit
   (192 bit), ruxsat havola berilganda tekshirilgan. Sarlavhalar: `attachment`
   (`filename*` UTF-8), `Access-Control-Allow-Origin: https://web.telegram.org`, `no-store`.
   Muddat oʻtsa — 404. Mini App `downloadFile` boʻlmagan eski Telegram'da havolani
   `openLink` bilan ochadi.
2. **Botga.** `POST /api/results/send` (MS-29: `POST /api/reports/:type/send`) PDF va Excel'ni yaratib, **bitta Rich Message**
   yuboradi: sarlavha, davr, asosiy raqamlar jadvali, ikki fayl bloki va «Ilovada ochish»
   tugmasi. Yuborish faqat `notifications` moduli orqali, navbat bilan amalga oshadi (CLAUDE.md). Telegram
   `sendRichMessage`ni 4xx bilan rad etsa (eski server, cheklov) — **zaxira**: oddiy matn va
   ikki `sendDocument`. 10 daqiqa ichida bir xil soʻrov qayta yuborilmaydi.
3. **Bitta yoʻl.** Havola, `/downloads` va kartochka — `modules/downloads` (`DownloadLinksService`,
   `FileCardService`); hisobot modullari faqat faylni yasaydi. MS-29 da «Jami» qatori kartochka
   raqamlariga aylanadi; eski Mini App yuboradigan `format` eʼtiborga olinmaydi (ikkala fayl keladi).
4. **Saqlash muddati.** `report_export` fayllari vaqtinchalik: `files.purge-exports` (har kecha
   03:30) 30 kundan eskilarini avval ombordan, keyin bazadan oʻchiradi va auditga bitta
   `file.purge` yozadi. Kerak boʻlsa fayl qayta yaratiladi; bot chatidagi nusxa Telegram'da qoladi.
5. ADR 0008 §5 bekor qilinmaydi: bot chatidagi fayl tarixda qoladi va ulashish oson. Endi esa
   foydalanuvchi faylni darhol qurilmaga saqlashi ham mumkin.

## Oqibatlar

- (+) Fayl ikki bosishda telefonda boʻladi; chatda chiroyli kartochka turadi.
- (+) Bitta fayl generatori: ekran, yuklab olish va bot bir xil hujjatni koʻradi.
- (−) Ommaviy token havolasi 10 daqiqa davomida kim qoʻlida boʻlsa ochiladi. Xavf kichik:
  havola faqat soʻragan xodimning Mini App'ida koʻrinadi, logga yozilmaydi (`/api/downloads/*`
  yoʻl tokeni maskalanadi).

## Oʻzgartirish (2026-12-08, T-224)

Egasi: «fileni yuklab olishda muammo borligi uchun fileni shunchaki botga yuborishning oʻzi qolsa yetarli».
Mini App'da yuklab olish (1-yoʻl) olib tashlandi: MainButton endi menyusiz — **«Botga yuborish (PDF + Excel)»**.
Sabab: `downloadFile` va brauzer havolasi koʻp qurilmada (ayniqsa Android va Desktop) ishonchsiz edi; bot kartochkasi
hamma joyda ishlaydi va chatda qoladi. Server `…/link` endpointlari va `/api/downloads/:token` web panel uchun qoladi.
