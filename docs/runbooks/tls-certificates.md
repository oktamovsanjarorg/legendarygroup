# Runbook: TLS sertifikatlari (B-05)

Reja: `docs/redesign/PLAN-FULL.md` B-05. Sertifikatni LG Caddy (`lg-prod-caddy-1`) oladi va yangilaydi
(Let's Encrypt, HTTP-01; saqlash — `caddy_data` volume). 80/443 — umumiy edge'da (`apps1-edge`, nginx).

## Hozirgi holat (2026-12-19, prod-check bilan o'qildi)

- `app.`, apex, `www.` sertifikatlari 2026-11-16 da berilgan, **2027-02-14** gacha. Caddy ~30 kun oldin (≈ 2027-01-15)
  yangilashga urinadi; `edge-caddy`dagi ARI oynasi 2027-02-13 dan boshlanadi — bu LG Caddy'niki emas.
- Monitoring (`monitor.sh` #5, `cert-days.sh`): muddati < 14 kun bo'lsa Telegram alert (soatiga bir marta).

## 16-dekabr xatosi sababi

Log: `lg-prod-caddy-1`, 2026-12-16 09:24–09:25 UTC —
`looking up info for HTTP challenge … no information found to solve challenge for identifier: <domen>`,
so'rov manbai — Let's Encrypt validatsiyasi, edge nginx (`172.18.0.2`) orqali.

Shu daqiqada (09:24:57) `edge-caddy` konfiguratsiyasi qayta yuklangan va unga LG domenlari (`legendary-academy.uz`,
`app.`, `www.`) qo'shilgan: u o'zi shu domenlar uchun ACME buyurtma bergan (`edge-caddy` logi 09:25:02 —
`HTTP 403 … unauthorized`). Let's Encrypt tekshiruv so'rovi esa edge orqali LG Caddy'ga yetgan — u bu tokenni
bilmaydi. 09:26 da tekshiruv `edge-caddy`ga tushib, u sertifikatni oldi. Ya'ni **bir xil domen uchun ikkita ACME
mijoz (edge-caddy va LG Caddy)** va port 80 bitta joyga yo'naltirilgan. LG Caddy'ning o'zida xato yo'q
(9-dekabrdagi `tls-alpn-01`/staging xatolari — DNS ko'chirishdan oldingi, tugagan).

> Bu xulosa loglardan; `apps1-edge` konfiguratsiyasi bu repoda emas va prod-check bilan o'qilmaydi.

## Yanvar yangilanishi o'tishi uchun (egasi/edge tomonida)

1. Bitta domen — bitta ACME mijoz: `edge-caddy`dan LG domenlari olib tashlanadi (yoki LG Caddy'dan `edge` ga ko'chiriladi — lekin ikkalasi emas).
2. Edge `:80` da `/.well-known/acme-challenge/*` ni LG domenlari uchun `lg-caddy:80`ga uzatadi (hozir nginx 308 bilan
   `https`ga yo'naltiradi — Let's Encrypt buni kuzatadi va 443 SNI orqali LG Caddy'ga yetadi; ishlashi 12-16 gacha tasdiqlangan).
3. Yangilanishdan keyin: `ssh prod "sudo prod-check logs lg-prod-caddy-1 500" | grep -i "obtained\|renew"`;
   `scripts`: `infra/scripts/cert-days.sh app.legendary-academy.uz` — 60+ kun bo'lishi kerak.

## Qo'lda tekshirish / zaxira yo'li

- Qolgan kun: `infra/scripts/cert-days.sh <host>`.
- Alert chiqsa: avval `prod-check loki '{container="lg-prod-caddy-1"} |= "obtain"' 3d 50` va `edge-caddy` logi; so'ng
  Sanjarga (sertifikat tugasa ilova ochilmaydi). Konteynerni qayta ishga tushirish yangilanishni majburlamaydi.
