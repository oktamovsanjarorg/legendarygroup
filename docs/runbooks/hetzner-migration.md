# Runbook — AWS → Hetzner ko'chirish va Hetzner'da tiklash (T-021, ADR 0009)

Server: Hetzner CPX12 `5.222.68.150` (Helsinki). Kirish: operator — `ssh lg-hetzner` (`sanjar`, sudo);
CI — `lgdeploy` (sudo'siz, docker guruhi). Env: `/etc/lg/production.env`.

## Tayyor (2026-12-05)

- `bootstrap-host.sh` qo'llangan (swap, Docker, ufw, SSH faqat kalit, root yopiq, fail2ban,
  `lg-monitor.timer`, `lg-backup.timer` 02:00 Toshkent).
- `/etc/lg/production.env` — SSM `/lg/prod/*` qiymatlari + yangi `POSTGRES_PASSWORD`, `LG_REGISTRY=ghcr.io/…`,
  S3 IAM user kalitlari (`lg-hetzner-files`, `lg-hetzner-backup`), `BACKUP_AGE_RECIPIENT`.
- age maxfiy kaliti: egasida `~/.config/lg/backup-age.key` + SSM `/lg/backup/AGE_IDENTITY`. **Serverda yo'q.**
- GitHub `production` environment: `HETZNER_HOST`, `HETZNER_SSH_KEY`, `HETZNER_KNOWN_HOSTS`.
- Sinov ko'chirishi: RDS `lg-prod-v2` dump → Hetzner'da xatosiz tiklandi, 67 jadvalning qatorlar soni mos
  (`mv_monthly_revenue` — materialized view, tiklashda yangilanadi), `lg_app` grant'lari (250),
  `forbid_mutation` triggerlari (11), 47 migratsiya joyida.

## Ko'chirish kuni (to'xtalish ~15–30 daqiqa)

0. **Bir kun oldin (egasi, eskiz.uz):** `app.`, apex, `www.` va `legendarygroup.uzbek-talim.uz` A-yozuvlari
   TTL'ini 3600 → 300 ga tushirish.
1. **Image'lar va stek:** Actions → _CD — Production (Hetzner)_ → `smoke: false`. Bo'sh bazada stek ko'tariladi
   (DNS hali AWS'da — Caddy sertifikat ololmaydi, bu normal).
2. **AWS'da ilovani to'xtatish** (SSM, `i-07ca8804414e23455`): `docker compose -p lg-prod stop worker bot api`.
   Caddy qoladi (502). Telegram webhook'larni o'zi qayta urinadi; xabarlar DB outbox'da — yo'qolmaydi.
3. **Yakuniy dump** (o'sha SSM buyrug'ida): `set -a; . /etc/lg/production.env` →
   `pg_dump "$MIGRATION_DATABASE_URL" -Fc -Z 6` → `sha256sum` → `aws s3 cp … s3://lg-prod-files-…/tmp-migration/`.
4. **Hetzner'da tiklash** (`lgdeploy`): dump'ni S3'dan `/var/backups/lg/cutover.dump`ga (files kalitlari bilan) →
   `/opt/lg/current/infra/scripts/hetzner/cutover-restore.sh /var/backups/lg/cutover.dump <sha256>`.
   Skript qatorlar sonini chiqaradi — RDS'dagi bilan solishtiriladi.
5. **DNS (egasi):** to'rtala A-yozuv → `5.222.68.150`. Caddy sertifikatlarni oladi (1–2 daqiqa);
   bot ishga tushganda `setWebhook` qiladi.
6. **Tekshiruv:** `curl https://app.legendary-academy.uz/api/health/ready`; Mini App va panelga kirish;
   botga `/start`; fayl yuklash/ochish (S3). Actions'da deploy'ni `smoke: true` bilan qayta ishga tushirish.
7. **AWS'ni to'xtatish:** EC2'da `docker compose -p lg-prod down` (volume'lar qoladi). 1 hafta kuzatuv,
   so'ng: EC2, RDS `lg-prod-v2` (yakuniy snapshot bilan) va ishlatilmayotgan `lg-prod` o'chiriladi, ECR tozalanadi.
   `cd-production.yml` (AWS) o'chiriladi, `release` trigger `cd-hetzner.yml`ga o'tadi. S3 + IAM + SSM qoladi.
8. S3'dagi `tmp-migration/` o'chiriladi.

**Orqaga qaytish (5-qadamgacha):** AWS'da `docker compose -p lg-prod start api worker bot` — DNS o'zgarmagan,
ma'lumot RDS'da. 5-qadamdan keyin Hetzner'da yozilgan ma'lumot faqat Hetzner'da — qaytish = teskari dump.

## Tiklash (server yo'qolsa)

1. Yangi Hetzner server (Ubuntu 24.04), `hetzner1` kaliti root'ga.
2. `sudo bash bootstrap-host.sh "$(cat ~/.ssh/lg-hetzner-deploy.pub)"`.
3. Env: S3 `lg-prod-backups-…/secrets/` dagi eng oxirgi `production-*.env.age` → `age -d -i backup-age.key`
   → `/etc/lg/production.env` (0640 root:lgdeploy). Backup bucket'ni o'qish — AWS admin (IAM user o'qiy olmaydi).
4. GitHub `HETZNER_HOST`/`HETZNER_KNOWN_HOSTS` yangilanadi → deploy (`smoke: false`).
5. Oxirgi dump: `db/daily/` yoki `db/predeploy/` → `age -d` → `cutover-restore.sh <dump> <sha256>`.
6. DNS → yangi IP.

## Backup tekshiruvi

- `systemctl list-timers lg-backup.timer`; `journalctl -u lg-backup -n 50`.
- Qo'lda: `sudo -u lgdeploy /opt/lg/current/infra/scripts/hetzner/backup.sh predeploy`.
- Yiqilsa — texnik Telegram chatiga alert (`notify-telegram.sh`).
