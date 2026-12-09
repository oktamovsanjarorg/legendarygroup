# Runbook — AWS → VPS (Contabo) ko'chirish va VPS'da tiklash (T-021, ADR 0009)

Server (2026-12-09 dan): Contabo Cloud VPS 6 `apps1` `77.216.231.250` (EU, 6 vCPU / 12 GB; LG, utest, skdmath,
sherzodabduxalimov uchun umumiy). Kirish: operator — `ssh apps1` (`sanjar`, sudo, kalit `~/.ssh/contabo1`);
CI — `lgdeploy` (sudo'siz, docker guruhi). Env: `/etc/lg/production.env`.

## Holat: 2026-12-09 21:13 da ko'chirildi

- Prod — Contabo `apps1`. Yakuniy dump: 68 jadvalning qatorlar soni mos, `forbid_mutation` 11 ta, S3 o'qiladi, birinchi
  `db/daily` backup yozildi. Yozuv to'xtashi — ~2 daqiqa (21:11–21:13 Toshkent).
- **DNS:** `app.`, apex, `www.` — Contabo'da (tasdiqlangan); `legendarygroup.uzbek-talim.uz` hali AWS IP'sida. AWS EC2'da `lg-forward` (nginx, TCP uzatish 80/443 → `77.216.231.250`)
  trafikni Contabo'ga uzatadi. DNS o'zgarib, TTL o'tguncha **EC2 `lg-prod` o'chirilmaydi**. Uzatgich orqali kelganlarning
  IP'si bitta (AWS) ko'rinadi — IP bo'yicha rate limit umumiy bo'ladi, shuning uchun DNS'ni cho'zmaslik kerak.
- AWS'da `api`/`worker`/`bot`/`caddy` va `lg-monitor.timer` to'xtatilgan — **qayta yoqilmaydi** (eski baza, o'sha bot).
- RDS `lg-prod` va `lg-prod-v2` **to'xtatilgan** (yakuniy snapshot `lg-prod-v2-final-20261209`). AWS 7 kundan keyin ularni o'zi
  qayta yoqadi — 2026-12-16 gacha o'chirish kerak.
- Qolgan: eski domen DNS'i (egasi) → `lg-forward` va EC2'ni to'xtatish → 2026-12-16 da EC2/RDS/ECR o'chirish.

## Tayyor

> 2026-12-05 dagi ishlar avvalgi Hetzner serverida (`5.222.68.150`) bajarilgan; Contabo'da hozircha faqat
> `bootstrap-host.sh` (2026-12-09). Env va sinov ko'chirishi Contabo'da qaytadan qilinadi. IAM user nomlari
> (`lg-hetzner-*`) tarixiy — ishlayveradi, o'zgartirilmaydi.

- `bootstrap-host.sh` qo'llangan (swap, Docker, ufw, SSH faqat kalit, root yopiq, fail2ban,
  `lg-monitor.timer`, `lg-backup.timer` 02:00 Toshkent).
- `/etc/lg/production.env` — SSM `/lg/prod/*` qiymatlari + yangi `POSTGRES_PASSWORD`, `LG_REGISTRY=ghcr.io/…`,
  S3 IAM user kalitlari (`lg-hetzner-files`, `lg-hetzner-backup`), `BACKUP_AGE_RECIPIENT`.
- age maxfiy kaliti: egasida `~/.config/lg/backup-age.key` + SSM `/lg/backup/AGE_IDENTITY`. **Serverda yo'q.**
- GitHub `production` environment: `VPS_HOST`, `VPS_SSH_KEY`, `VPS_KNOWN_HOSTS`.
- Sinov ko'chirishi: RDS `lg-prod-v2` dump → avvalgi serverda xatosiz tiklandi, 67 jadvalning qatorlar soni mos
  (`mv_monthly_revenue` — materialized view, tiklashda yangilanadi), `lg_app` grant'lari (250),
  `forbid_mutation` triggerlari (11), 47 migratsiya joyida.

## Edge (bir server — bir nechta loyiha)

80/443 — LG'da emas, umumiy edge'da: repo `oktamovsanjarorg/apps1-edge`, serverda `/opt/edge` (nginx).
443 — SNI bo'yicha passthrough (TLS LG Caddy'sida, sertifikatlar `caddy_data`da) + PROXY protocol
(`infra/caddy/vps/global/proxy-protocol.caddy` — Caddy mijoz IP'sini ko'radi, rate limit to'g'ri ishlaydi). HTTP metrikalari — `global/metrics.caddy` + `sites/metrics.caddy` (`lg-caddy:9180`, faqat edge tarmog'ida).
LG Caddy'si `edge` tarmog'ida `lg-caddy` taxallusi bilan (`compose.vps.yml`). Edge LG'dan **oldin**
ko'tariladi — `edge` tarmog'i bo'lmasa LG deploy'i yiqiladi. HTTP/3 yo'q (h1/h2).

## Ko'chirish kuni (to'xtalish ~15–30 daqiqa)

0. **Bir kun oldin (egasi, eskiz.uz):** `app.`, apex, `www.` va `legendarygroup.uzbek-talim.uz` A-yozuvlari
   TTL'ini 3600 → 300 ga tushirish.
1. **Image'lar va stek:** Actions → _CD — Production (VPS — Contabo)_ → `smoke: false`. Bo'sh bazada stek ko'tariladi
   (DNS hali AWS'da — Caddy sertifikat ololmaydi, bu normal).
2. **AWS'da ilovani to'xtatish** (SSM, `i-07ca8804414e23455`): `docker compose -p lg-prod stop worker bot api`.
   Caddy qoladi (502). Telegram webhook'larni o'zi qayta urinadi; xabarlar DB outbox'da — yo'qolmaydi.
3. **Yakuniy dump** (o'sha SSM buyrug'ida): `set -a; . /etc/lg/production.env` →
   `pg_dump "$MIGRATION_DATABASE_URL" -Fc -Z 6` → `sha256sum` → `aws s3 cp … s3://lg-prod-files-…/tmp-migration/`.
4. **VPS'da tiklash** (`lgdeploy`): dump'ni S3'dan `/var/backups/lg/cutover.dump`ga (files kalitlari bilan) →
   `/opt/lg/current/infra/scripts/vps/cutover-restore.sh /var/backups/lg/cutover.dump <sha256>`.
   Skript qatorlar sonini chiqaradi — RDS'dagi bilan solishtiriladi.
5. **DNS (egasi):** uchta A-yozuv (`app.`, apex, `legendarygroup.uzbek-talim.uz`) → `77.216.231.250`; `www.` — CNAME,
   o'zi ergashadi. So'ng VPS'da `docker restart lg-prod-caddy-1` (DNS'gacha yiqilgan ACME urinishlari kutish
   oralig'ini uzaytirgan bo'ladi) — Caddy sertifikatlarni oladi (1–2 daqiqa);
   bot ishga tushganda `setWebhook` qiladi.
6. **Tekshiruv:** `curl https://app.legendary-academy.uz/api/health/ready`; Mini App va panelga kirish;
   botga `/start`; fayl yuklash/ochish (S3). Actions'da deploy'ni `smoke: true` bilan qayta ishga tushirish.
7. **AWS'ni to'xtatish:** EC2'da `docker compose -p lg-prod down` (volume'lar qoladi). 1 hafta kuzatuv,
   so'ng: EC2, RDS `lg-prod-v2` (yakuniy snapshot bilan) va ishlatilmayotgan `lg-prod` o'chiriladi, ECR tozalanadi.
   `cd-production.yml` (AWS) o'chiriladi, `release` trigger `cd-vps.yml`ga o'tadi. S3 + IAM + SSM qoladi.
8. S3'dagi `tmp-migration/` o'chiriladi.

**Orqaga qaytish (5-qadamgacha):** AWS'da `docker compose -p lg-prod start api worker bot` — DNS o'zgarmagan,
ma'lumot RDS'da. 5-qadamdan keyin VPS'da yozilgan ma'lumot faqat VPS'da — qaytish = teskari dump.

## Tiklash (server yo'qolsa)

1. Yangi VPS (Ubuntu 24.04), operator kaliti root'ga; avval `sanjar` sudo user'i, keyin bootstrap (root yopiladi).
2. `sudo bash bootstrap-host.sh "$(cat ~/.ssh/lg-hetzner-deploy.pub)"`; edge — `apps1-edge` README bo'yicha.
3. Env: S3 `lg-prod-backups-…/secrets/` dagi eng oxirgi `production-*.env.age` → `age -d -i backup-age.key`
   → `/etc/lg/production.env` (0640 root:lgdeploy). Backup bucket'ni o'qish — AWS admin (IAM user o'qiy olmaydi).
4. GitHub `VPS_HOST`/`VPS_KNOWN_HOSTS` yangilanadi → deploy (`smoke: false`).
5. Oxirgi dump: `db/daily/` yoki `db/predeploy/` → `age -d` → `cutover-restore.sh <dump> <sha256>`.
6. DNS → yangi IP.

## Backup tekshiruvi

- `systemctl list-timers lg-backup.timer`; `journalctl -u lg-backup -n 50`.
- Qo'lda: `sudo -u lgdeploy /opt/lg/current/infra/scripts/vps/backup.sh predeploy`.
- Yiqilsa — texnik Telegram chatiga alert (`notify-telegram.sh`).
