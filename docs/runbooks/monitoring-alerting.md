# Runbook: Monitoring va Alertlar (T-016, 06 §6)

Ushbu runbook Legendary Group tizimining barcha qatlamlarida (API, Worker, Bot, Web, Mini App, DB, Redis) monitoring, metrikalar yig'ish va texnik Telegram guruhiga ogohlantirish (alert) yuborish tartibini belgilaydi.

---

## 1. Monitoring arxitekturasi va vositalari

| Qatlam         | Vosita                                                             | Maqsad                                            |
| -------------- | ------------------------------------------------------------------ | ------------------------------------------------- |
| **Metrikalar** | Prometheus OpenMetrics (`GET /api/health/metrics`) → Grafana Cloud | RPS, p95 latentsiya, DB/Redis holati, navbatlar   |
| **Xatolar**    | Sentry (release tegi va source map'lar bilan)                      | 5xx xatoliklar, brauzer va Telegram xatolari      |
| **Loglar**     | Pino JSON → Grafana Alloy → Grafana Cloud Loki                     | Strukturali qidiruv, audit va xatolik stack trace |
| **Alertlar**   | `infra/scripts/monitor.sh` (prod, systemd timer) → Telegram bot    | Texnik chatga kritik xabarlar                     |
| **Uptime**     | Grafana Synthetic / tashqi UptimeRobot (har 1 daq)                 | `/api/health/ready` va bot webhook tekshiruvi     |

---

## 2. Metrikalar endpointi (`/api/health/metrics`)

API har qanday Prometheus/OpenMetrics qabul qiluvchi vosita uchun quyidagi asosiy ko'rsatkichlarni taqdim etadi.
**Faqat ichki tarmoqdan:** Caddy tashqaridan `/api/health/metrics` ga 404 qaytaradi; yig'uvchi (agent) Docker tarmog'ida `http://api:3000/api/health/metrics` ga murojaat qiladi.

- `process_uptime_seconds` — API jarayoni ish vaqti (soniya)
- `process_heap_used_bytes`, `process_heap_total_bytes`, `process_rss_bytes` — Node.js xotira bandligi
- `service_database_up` — PostgreSQL bazasi holati (1 — sog'lom, 0 — uzilgan)
- `service_redis_up` — Redis ulanishi holati (1 — sog'lom, 0 — uzilgan)
- `business_pending_submissions` — Tekshiruv kutayotgan to'lov cheklari soni
- `business_pending_guardians` — Tasdiq kutayotgan ota-ona arizalari soni

---

## 3. Texnik Telegram guruhiga Alert qoidalari (06 §6)

Quyidagi hodisalar yuz berganda darhol Telegram guruhiga bildirishnoma yuboriladi:

1. **API Health-check ketma-ket 2 marta muvaffaqiyatsiz bo'lsa:** darhol CRITICAL alert.
2. **Server diski bandligi > 80%:** WARNING alert.
3. **Database yoki Redis ulanishi uzilsa:** CRITICAL alert.
4. **BullMQ navbatlarida xatoliklar (failed jobs > 10 / soat):** WARNING alert.
5. **Zaxira nusxa (backup) yoki oylik restore drill muvaffaqiyatsiz bo'lsa:** CRITICAL alert.
6. **Oylik hisob-kitob (invoice) cron ishlamay qolsa (oyning 1-sanasi 01:00 gacha):** CRITICAL alert.

### Qo'lda alert yuborishni sinash:

```bash
./scripts/send-telegram-alert.sh INFO "Test" "Monitoring tizimi muvaffaqiyatli ishga tushirildi"
```

---

## 4. Prod'da ishga tushirish (systemd timer)

Prod — Contabo `apps1`. `infra/scripts/vps/bootstrap-host.sh`
`lg-monitor.service` + `lg-monitor.timer` ni o'rnatadi: har 5 daqiqada
`/opt/lg/current/infra/scripts/monitor.sh`.

- Deploy xabari (2026-11-16): `remote-deploy.sh` shu chatga «✅ yangi versiya chiqdi (<teg>)» va
  oldingi relizdan beri commit sarlavhalari (`release-log.txt`, ko'pi bilan 15 ta) yuboradi;
  yiqilsa — «❌ … deploy yiqildi (bosqich: …)». Skriptlar: `notify-telegram.sh`, `release-notes.sh`.
- `migrate` — bir martalik servis: `Exited (0)` alert emas, faqat nol bo'lmagan kod.
- Tekshiruvlar: tashqi `https://<APP_DOMAIN>/api/health/ready` (2 marta ketma-ket yiqilsa), disk > 80%,
  `lg-prod` konteynerlari `running` emas (2 marta ketma-ket — deploy paytidagi qayta yaratish alert emas).
- API: 5xx > 2% va p95 > 1 s — oxirgi 5 daqiqa (kamida 20 so'rov), `infra/scripts/api-stats.py`
  API pino loglaridan (`/api/health/*` hisobga olinmaydi).
  - **5xx** — birinchi tekshiruvdayoq alert. So'rov umuman bo'lmasa (0) «tiklandi» yuborilmaydi.
  - **p95** — 2 marta **ketma-ket** oshsa alert (bitta sekin sahifa ochilishi alert emas). 20 dan kam
    so'rovli tekshiruv hisobga olinmaydi: sanoqni nolga tushirmaydi va «tiklandi» demaydi. Oxirgi sekin
    tekshiruvdan 30 daqiqadan ko'p o'tsa, eski sanoq eskiradi. Sanoq: `/var/lib/lg/monitor/apip95.fail`.
  - Sinov (soxta `docker`/`curl` bilan, prod'ga tegmaydi): `bash infra/scripts/monitor_test.sh`.
- Skript prod'ga **reliz bilan** yetadi: `cd-vps` `infra/scripts` ni `/opt/lg/releases/<teg>` ga ko'chiradi,
  timer `/opt/lg/current/infra/scripts/monitor.sh` ni ishga tushiradi. `bootstrap-host.sh` faqat
  timer/servisni o'rnatadi — skript o'zgarganda uni qayta ishga tushirish shart emas.
- 5xx alertida eng ko'p 5xx bergan 3 tagacha endpoint ham chiqadi (jami ≤ 4 qator): `12× GET /api/groups/:id`
  — query'siz, path'dagi ID'lar `:id` bilan birlashtiriladi.
- **Xato monitoringi (S-04, Q-11 a):** `api`/`worker`/`bot` loglarida `level >= error` yoki `alert: true`
  yozuvlari `infra/scripts/log-errors.py` orqali yig'iladi. Yangi turdagi xato (7 kunda ko'rinmagan) —
  darhol «🆕 yangi xato»; takrorlari faqat sanaladi va kuniga bir marta (Toshkent 09:00 dan keyin)
  «📋 kunlik takroriy xatolar» bo'lib keladi — bir xil xato soatiga bir martadan ko'p kelmaydi.
  Shovqin bo'lmasligi uchun `/etc/lg/production.env`da `LOG_ALERTS_ENABLED=1` qo'yilganda yoqiladi
  (B-02 tuzatilgandan keyin). Telefon raqamlari (7+ raqam) yashiriladi. Sinov: `python3 infra/scripts/log-errors_test.py`.
- Bir xil alert ko'pi bilan soatiga bir marta; tiklanganda "✅ tiklandi".
- Chat: `/etc/lg/production.env` → `ALERTS_TELEGRAM_CHAT_ID` (ixtiyoriy; yo'q bo'lsa faqat jurnal). Bot — asosiy bot tokeni.
- Jurnal: `journalctl -u lg-monitor --since -1h`; holat: `systemctl list-timers lg-monitor.timer`.
- Lokal/staging uchun eski `scripts/monitor-health-alerts.sh` qoladi.
