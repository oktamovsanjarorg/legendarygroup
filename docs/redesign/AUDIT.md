# Audit: hozirgi holat (2026-12-18)

> Manba: `main` (v0.25.0, `8aedca3`), `redesign` branch (`e60039c`), `docs/09-tasks.md`, GitHub (PR va issue'lar),
> prod (`prod-check`: health, Loki 7 kun, SQL faqat agregat), staging (Playwright, 390 va 1440 px).
> Shaxsiy ma'lumot ko'chirilmagan: faqat sonlar va xato matnlari.
> Foydalanish sonlari va UI qarzi [ARCHITECTURE.md](ARCHITECTURE.md) §2–3 da; bu hujjat ularni takrorlamaydi, to'ldiradi.

## 1. Bir qarashda

| Soha        | Holat                                                                                                           |
| ----------- | --------------------------------------------------------------------------------------------------------------- |
| Prod        | Sog'lom: 6 konteyner `healthy`, faol ogohlantirish yo'q, disk 31%, xotira 8,2 GB bo'sh, zaxira har kuni tushadi |
| Reliz       | v0.25.0 prodda (`git-8aedca3`), `main` bilan bir xil                                                            |
| Xatolar     | 7 kunda 2 turdagi takrorlanuvchi xato (§3), 1 ta qotib qolgan navbat, 1 ta sertifikat ogohlantirishi            |
| Foydalanish | 123 o'quvchi, shundan 33 tasi ilovada; 33 o'quvchining ota-onasi ulangan; pul faqat naqd; 26 jadval bo'sh       |
| Backlog     | 159 vazifa ✅, 45 ta 🟨 (ko'pi "biznes mantiqini ko'rib chiqish qolgan"), 7 ta ⬜                               |
| GitHub      | Ochiq PR: faqat #312 (redesign rejasi). Ochiq issue yo'q. Renovate PR'lari umuman yo'q                          |
| Redesign    | Reja va maketlar #312 da; R-01a (palitra, shriftlar) `redesign` branch'iga merge bo'lgan (#313)                 |
| Kod sifati  | `eslint-disable` 0, `any` 0, `TODO` 1, biznes kodda `new Date()` 1; test fayllari: api 144, miniapp 96, web 41  |

## 2. Prod sog'ligi

| Tekshiruv           | Natija                                                                                              |
| ------------------- | --------------------------------------------------------------------------------------------------- |
| `prod-check health` | `lg-prod-{api,worker,bot,caddy}` 8 soatdan beri `healthy` (oxirgi deploy), postgres va redis 7 kun  |
| `prod-check alerts` | Faol ogohlantirish yo'q                                                                             |
| Disk, xotira        | 193 GB dan 60 GB band; 11 GB dan 8,2 GB bo'sh                                                       |
| Zaxira              | S3 ga har kuni 02:00 da, oxirgisi `lg-2026-12-17T210002Z-daily.dump.age` (748 KB), holati `success` |
| Baza hajmi          | 19 MB, 77 jadval                                                                                    |
| Bosh sahifa javobi  | `/app/` 0,41 s (staging serveridan), HTTP/2 va `alt-svc: h3`, HSTS va CSP bor                       |
| Sertifikat          | Uchala domen 2027-02-14 gacha                                                                       |

Tiklash sinovi (restore drill) oxirgi marta 2026-11-15 da AWS RDS'da o'tkazilgan. Prod 2026-12-09 da Contabo'ga ko'chgan: **yangi joyda zaxiradan tiklash hali sinalmagan**.

## 3. Prod xatolari (Loki, 7 kun)

| #   | Qayerda | Xato                                                                                                     | Soni | Sabab                                                                                                                                                                   | Reja  |
| --- | ------- | -------------------------------------------------------------------------------------------------------- | ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----- |
| 1   | api     | `RangeError: allocateFifo: summa musbat boʻlishi shart` (`GET /api/billing/payments/preview?…&amount=0`) | 16   | To'lov formasi summa 0 bo'lganda ham oldindan ko'rishni so'raydi; API 400 o'rniga 500 qaytaradi                                                                         | B-01  |
| 2   | worker  | `UnrecoverableError: Telegram 400: … message is not modified`                                            | 28   | Xabarni o'zgartirishda matn bir xil bo'lsa Telegram 400 beradi; bu xato emas, lekin ish "yiqildi" deb belgilanadi va `alert: true` ketadi                               | B-02  |
| 3   | worker  | `permission denied for materialized view mv_monthly_revenue`                                             | 3    | 13-dekabrgacha; #219 (`GRANT MAINTAIN`) bilan tuzatilgan, keyin takrorlanmagan                                                                                          | yopiq |
| 4   | caddy   | `no information found to solve challenge` (3 domen)                                                      | 7    | 16-dekabrda Let's Encrypt HTTP tekshiruvi LG Caddy'ga kelgan, javob topilmagan. Sertifikatlar hozir yaroqli; yanvar o'rtasidagi yangilanish o'tishi tekshirilishi kerak | B-05  |
| 5   | baza    | 3 ta `announcement` xabari 2026-11-24 dan beri `queued` holatida                                         | 3    | Navbatda qolib ketgan, qayta urinilmagan                                                                                                                                | B-03  |

`lg-prod-bot-1` da 7 kunda xato yo'q. Caddy'da 5xx javob topilmadi.

Xatolar faqat Loki'dan qidirib topildi: Sentry yoki xato bo'yicha avtomatik ogohlantirish yo'q (T-016 ning ochiq qismi). 1-xato 11-dekabrdan beri takrorlanadi va hech kim bilmagan. LG uchun Prometheus'da HTTP metrikasi (so'rovlar soni, p95) ham topilmadi.

## 4. Foydalanish: ARCHITECTURE §2 ga qo'shimcha

| Ko'rsatkich                           | Son                                                                                                         |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| O'quvchilar                           | 123, shundan Telegram'ga ulangan 33                                                                         |
| Ota-onasi botda bo'lgan o'quvchilar   | 33 (29 ota-ona). Qolgan **90 o'quvchi uchun "kelmadi" va to'lov xabari hech kimga bormaydi**                |
| Audit yozuvlari, 14 kun, rol bo'yicha | direktor 353, o'quvchi 333, ota-ona 143, ma'mur 86, ustoz 13                                                |
| Eng ko'p amallar, 14 kun              | kirish 564, ota-ona taklifi 56 (24 tasi qabul), o'quvchi so'rovi tasdig'i 36, davomat saqlash 32, to'lov 16 |
| Hisoblar (invoice)                    | 125 ta: **121 tasi bekor (`void`)**, 3 tasi to'langan, 1 tasi ochiq                                         |
| Ledger                                | hisoblangan 77,6 mln, hisobdan chiqarilgan 74,7 mln (120 yozuv), to'lov 13,4 mln (22), teskari yozuv 4      |
| To'lovlar                             | 26, hammasi naqd; 4 tasi bekor qilingan                                                                     |
| Xabarlar                              | 323: 320 yuborilgan, 3 navbatda (§3, 5-qator)                                                               |
| Yozishma                              | 3 suhbat, 13 xabar                                                                                          |
| Onlayn test                           | 1 test yaratilgan, 0 urinish                                                                                |

Ikki xulosa ARCHITECTURE'da yo'q edi:

1. **Yanvar birinchi haqiqiy hisob-kitob oyi bo'ladi.** Oktyabr va dekabr hisoblari 3–9 dekabrda "hisobni noldan boshlash" (BR-39) bilan hisobdan chiqarilgan. 1-yanvarda tizim 120 dan ortiq hisobni o'zi yaratadi, keyin qarz eslatmalari ota-onalarga ketadi. Bu oqim prodda hali bir marta ham to'liq ishlamagan, billing modullari esa "biznes mantiqini ko'rib chiqish qolgan" holatida (T-201…T-209). 13 kun bor.
2. **O'quvchilarning to'rtdan uch qismi tizimdan tashqarida.** 123 dan 33 tasi ilovaga kirgan, 33 tasining ota-onasi ulangan. Redesign shu 33 kishining ekranini chiroyli qiladi; qolgan 90 tasiga yetish alohida ish (F-01).

## 5. Staging va hozirgi ekranlar

Staging (`staging.legendary-academy.uz`) `main` da, 5 konteyner `healthy`. Ma'lumot kam: 1 guruh, 7 o'quvchi, dars, davomat, to'lov va test yo'q; o'quvchi roli bilan foydalanuvchi yo'q. Shu sabab ekranlarning ko'pi bo'sh holatda ko'rinadi (R-02 c: namunaviy ma'lumot buyrug'i).

Playwright bilan imzolangan sinov `initData` orqali direktor, ustoz va ota-ona sifatida 390 va 1440 px da ochildi. Rasmlar [hozir/](hozir/) da: 01–12 (avvalgi ish) va 13–20 (shu audit).

| Rasm                                               | Kuzatuv                                                                                     |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| [13-moliya](hozir/13-moliya.png)                   | To'rtta "0 so'm" katagi va ko'k tugma. Prodda ham shunday: xarajat va oylik kiritilmagan    |
| [14-davomat](hozir/14-davomat.png)                 | "Bu kuni dars yo'q" va pastda yana "Hamma kelgan yoki hali belgilanmagan": ikki bo'sh holat |
| [15-tolovlar-guruh](hozir/15-tolovlar-guruh.png)   | Har qatorda ko'k "To'ladi · 500 000 so'm" tugmasi: ro'yxat tugmalar devoriga aylangan       |
| [16-qarzdorlar](hozir/16-qarzdorlar.png)           | Hamma qator bir xil qizil; necha kun o'tgani ko'rinmaydi                                    |
| [17-natijalar](hozir/17-natijalar.png)             | To'rtta bo'sh katak ("—"), ikki qator tab                                                   |
| [18-ustoz-yana](hozir/18-ustoz-yana.png)           | Sarlavha "Profil va oylik", tab nomi "Yana"; ekranning yarmi bo'sh holat                    |
| [19-xabarlar-1440](hozir/19-xabarlar-1440.png)     | Kompyuterda o'ng tomon yashil naqshli bo'sh maydon                                          |
| [20-oquvchilar-1440](hozir/20-oquvchilar-1440.png) | Ro'yxat 290 px ustunda, ekranning 70% i bo'sh; har qatorda 3 ta rangli belgi                |

Audit paytida kuzatilgan, tasdiqlash kerak: ilova ichki sahifa manzili bilan ochilganda (`/app/staff/finance`) bosh sahifaga qaytadi. Sahifani yangilash yoki ichki havolani ulashish ishlamasligi mumkin (B-06).

## 6. Backlog (`docs/09-tasks.md`)

| Guruh                                           | Vazifalar                                                                         | Haqiqiy holat                                                                                          |
| ----------------------------------------------- | --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| "Biznes mantiqini to'liq ko'rib chiqish qolgan" | T-109, T-113, T-115, T-119, T-201…T-209, T-302, T-304, T-305, T-405, T-501, T-502 | Kod prodda ishlaydi, lekin 14-noyabrdagi bitta katta commit hech qachon to'liq tekshirilmagan          |
| "UI maket qabulisiz qilingan"                   | T-110, T-114, T-116, T-117, T-118, T-120, T-206, T-404, T-503, T-017c             | Redesign shu ekranlarni qayta chizadi: qabul redesign maketlari bo'yicha bo'ladi                       |
| Infratuzilma                                    | T-011…T-016, T-018, T-021                                                         | Prod Contabo'da ishlaydi; ochiq: xato monitoringi, Contabo'da tiklash sinovi, staging ma'lumoti        |
| Yakunlanmagan funksiya                          | T-104, T-111, T-112, T-145, T-126, T-227, T-306                                   | Qolgani asosan web panel qismi yoki redesign ichida (T-227 → R-12)                                     |
| Boshlanmagan                                    | T-223, T-228, T-256, T-280, T-281, T-507, T-508                                   | T-508 amalda boshlangan (markaz ishlayapti), hujjatda ⬜                                               |
| Shartnoma (contract) bosqichi                   | T-147 2-bosqich                                                                   | `password_hash`, `totp_secret`, `staff_invites` (11 qator), `user_backup_codes` (10 qator) hali bazada |

Hujjat va haqiqat orasidagi farqlar:

- `docs/security/asvs-l2-checklist.md` hali "Argon2id parollar, 2FA TOTP" deb yozadi; ular T-146/T-147 da olib tashlangan.
- T-508 ("birinchi ustoz bilan ishga tushirish") ⬜, markaz esa 2026-11-14 dan ishlaydi.
- T-148 "web panel yopiladi" bekor qilingan (Q-116), ADR 0008 va ARCHITECTURE "yopilmoqda" deydi. `apps/web` 226 fayl, 41 test: qarovsiz ham, yopilmagan ham.

## 7. Texnik qarz, xavfsizlik, tezlik

| Soha       | Topilma                                                                                                                                                                                                       | Reja             |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| Qarz       | 20 ga yaqin modul to'liq tekshirilmagan (§6, 1-qator); eng xavflisi pul: billing, oylik, kassa                                                                                                                | D-01             |
| Qarz       | Ishlatilmaydigan eski narsalar: tickets API (0 qator), parol/TOTP ustunlari, web panel taqdiri noaniq                                                                                                         | D-02…D-04        |
| Qarz       | Staging migratsiya tartibi branch sinashda buzilgan (PLAN.md "Topilganlar")                                                                                                                                   | B-04             |
| Xavfsizlik | OWASP ZAP skaneri real muhitda ishlatilmagan (T-505)                                                                                                                                                          | S-01             |
| Xavfsizlik | CSP keng: `connect-src 'self' https:` va `img-src … https:` istalgan HTTPS manzilga ruxsat beradi                                                                                                             | S-03             |
| Xavfsizlik | Xato monitoringi yo'q; Contabo'da tiklash sinalmagan; Renovate PR ochmayapti (bog'liqliklar yangilanmaydi)                                                                                                    | S-04, S-05, S-08 |
| Tezlik     | Mini App birinchi ochilishda rol bo'lagidan oldin ~830 KB JS (siqilmagan): `index` 304, `session` 301, `telegram-web-app` 128, `zod` 95. Toshkent → Germaniya RTT 130–200 ms. Redesign shriftlari yana +55 KB | P-01             |
| Tezlik     | k6 yuklama testi real muhitda ishlatilmagan (T-504); HTTP p95 o'lchanmaydi                                                                                                                                    | P-03, P-04       |

Yaxshi tomoni: kod qoidalari ushlab turilgan (`eslint-disable` va `any` yo'q), ranglar semantik token orqali berilgan, zaxira va deploy zanjiri ishlaydi, ota-onaga reyting API va PDF darajasida yopilgan (#308).

## 8. Redesign rejasidagi (#312) kamchiliklar va bu PR'da to'ldirilgani

| Kamchilik                                                                                         | Nima qilindi                                                                                          |
| ------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Ota-ona maketida "3-o'rin" bor edi (`ilova-07`): Sanjar qarori va Q-42 ga zid                     | Olib tashlandi: o'z natijasi va guruh o'rtachasiga nisbatan farq                                      |
| Kompyuter maketlari 1180 px, faqat 2 sahifa (Bugun, Statistika)                                   | Hamma kompyuter maketi 1440 px; yangi: o'quvchilar va karta, dars, to'lovlar, xabarlar                |
| R-14 (60 ga yaqin ekran) maketsiz edi                                                             | Yangi maketlar: xabarlar, kalendar, xarajat, kassa, oylik, sozlamalar, xodimlar, audit, lidlar, e'lon |
| Ustozning Guruhlarim, Jadval, Yana tablari maketsiz                                               | `panel-16`                                                                                            |
| Ota-onani ulash oqimi yo'q edi (asosiy muammo deb yozilgan, lekin ekran yo'q)                     | `ilova-11`, `panel-15` (ota-onasiz o'quvchilar)                                                       |
| Reja faqat ko'rinishni qamragan: prod xatolari, yanvar hisobi, xavfsizlik, tezlik, eski qarz yo'q | [PLAN-FULL.md](PLAN-FULL.md)                                                                          |
| 6 ta qaror bor edi; redesign'dan tashqari savollar yo'q                                           | [QUESTIONS.md](QUESTIONS.md): 17 ta savol, har biriga tavsiya                                         |
