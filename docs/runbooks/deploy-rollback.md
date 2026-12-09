# Runbook: Deploy va Rollback (T-014, 06 §4)

Ushbu runbook Legendary Group tizimining **Staging** va **Production** muhitlariga deploy qilish, avtomatik smoke testlar va favqulodda vaziyatlarda rollback (orqaga qaytarish) tartibini belgilaydi.

---

## 1. Umumiy arxitektura va qoidalar

- **Staging:** `main` branchiga har bir merge bo'lganda avtomatik ravishda deploy qilinadi (`.github/workflows/cd-staging.yml`).
- **Production:** Faqat reliz teglari (`vX.Y.Z`) e'lon qilinganda, GitHub Environment orqali inson tasdig'i (Director / DevOps) olingandan so'ng deploy qilinadi.
- **Deploy vaqti:** Ish vaqtidan tashqari tavsiya etiladi (darslar 08:00–20:00 oralig'ida bo'ladi).
- **Idempotentlik:** Deploy skripti bir necha marta qayta ishlatilganda ham tizim holatini buzmaydi.

---

## 1a. Production oqimi (GitHub Actions → SSH → Contabo, 2026-12-09)

```
reliz (release-please) yoki Actions → "CD — Production (VPS — Contabo)" → Run
  → production environment: egasi tasdiqlaydi
  → amd64 image'lar → GHCR (teg bor bo'lsa — o'tkaziladi)
  → SSH (`lgdeploy`): /opt/lg/releases/<teg>/infra/scripts/vps/remote-deploy.sh
        backup.sh predeploy → GHCR login → deploy.sh (migrate, up, healthy; yiqilsa — avto-rollback)
        → /opt/lg/current symlink, oxirgi 5 reliz qoladi
  → HTTPS smoke: /api/health/ready, /, /app/
```

**Sirlar** — faqat serverda `/etc/lg/production.env` (0640 root:lgdeploy), git va GitHub'da yo'q. O'zgargan fayl keyingi
backup'da shifrlanib S3 `secrets/`ga tushadi. O'zgartirilgach: `docker compose … up -d` (pastda) yoki qayta deploy.

**GitHub** — `production` environment: `VPS_HOST`, `APP_DOMAIN`; sirlar `VPS_SSH_KEY`, `VPS_KNOWN_HOSTS`.

**Rollback (prod):** Actions → shu workflow → `ref` = oldingi commit/teg (image GHCR'da bor, qayta yig'ilmaydi). Serverda:

```bash
ssh apps1
sudo -u lgdeploy bash -c 'cd /opt/lg/current && LG_EXTRA_COMPOSE=compose.vps.yml infra/scripts/rollback.sh production <git-teg>'
```

**Qo'lda compose (prod):** `cd /opt/lg/current && LG_TAG=$(cat /var/lib/lg/production.current_tag) docker compose -p lg-prod
--env-file /etc/lg/production.env -f compose.prod.yml -f compose.vps.yml <buyruq>`.

**Bot webhook** — bot har ishga tushishda `setWebhook` qiladi. Server IP'si o'zgarsa Telegram eski IP'ni eslab qoladi:
avval `deleteWebhook?drop_pending_updates=false`, so'ng botni restart qiling.

## 2. Deploy oqimi (`deploy.sh`)

Deploy skripti quyidagi qat'iy ketma-ketlikda ishlaydi:

1. **Konfiguratsiya tekshiruvi:** `/etc/lg/<muhit>.env` (yoki `.env.<muhit>`) va `LG_TAG` mavjudligi tekshiriladi.
2. **Oldingi tegni saqlash:** Favqulodda rollback uchun joriy ishlayotgan versiya tegi saqlanadi.
3. **Deploydan oldingi backup (Prod):** `vps/backup.sh predeploy` (shifrlangan dump → S3 `db/predeploy/`).
4. **Image pull:** Yangi konteynerlar yuklab olinadi (`docker compose pull`).
5. **DB migratsiyasi:** `migrate` bir martalik servisi orqali yangi DDL migratsiyalari va rollar tekshiriladi. Agar migratsiya yiqilsa, yangilanish to'xtatiladi.
6. **Rolling update:** Servislar sog'lomlik tekshiruvi (healthcheck) bilan yangilanadi (`docker compose up -d`).
7. **Smoke test:** 60 soniya ichida API `healthy` statusiga o'tishi tekshiriladi.
8. **Avtomatik Rollback:** Agar smoke test o'tmasa, skript avtomatik tarzda `rollback.sh` ni ishga tushirib, avvalgi barqaror versiyani tiklaydi.

### Qo'lda deploy qilish:

```bash
# Staging muhitiga deploy
./infra/scripts/deploy.sh staging <GIT_SHA>

# Production — faqat Actions orqali (§1a)
```

---

## 3. Bitta buyruqli Rollback (`rollback.sh`)

Agar yangi versiya chiqqandan so'ng kutilmagan biznes xatolari yoki nosozliklar yuzaga kelsa, bitta buyruq bilan oldingi barqaror versiyaga qaytiladi:

```bash
# Avvalgi barqaror versiyaga qaytish (avtomatik ravishda oxirgi saqlangan tegga)
LG_EXTRA_COMPOSE=compose.vps.yml ./infra/scripts/rollback.sh production

# Yoki aniq bir versiya tegiga qaytarish
LG_EXTRA_COMPOSE=compose.vps.yml ./infra/scripts/rollback.sh production v0.9.8
```

---

## 4. Xatolar va bartaraf etish (Troubleshooting)

1. **DB migratsiyasi qotib qolsa (lock):**
   - Agar biror tranzaksiya jadvallarni qulflab qo'ygan bo'lsa:
     ```sql
     SELECT pid, query, state, age(clock_timestamp(), query_start)
     FROM pg_stat_activity
     WHERE state != 'idle' AND query NOT ILIKE '%pg_stat_activity%';
     ```
   - Qulflagan jarayonni to'xtatish: `SELECT pg_terminate_backend(<pid>);`

2. **Konteynerlar `unhealthy` bo'lib qolsa:**
   - Loglarni ko'rish:
     ```bash
     docker compose --env-file /etc/lg/prod.env -f compose.prod.yml logs --tail 100 api
     ```

## 5. Domenni almashtirish

Tartib muhim: S3 CORS va env yangilanmasdan deploy qilinsa, Mini App'dan chek yuklash (presigned POST) ishlamaydi.

1. DNS: `app`, apex va `www` → server IP (`77.216.231.250`). Tekshiruv: `dig +short app.<domen>`.
2. S3 CORS: `prod.tfvars`da `app_domain = "app.<domen>"` → `tofu plan` (faqat `aws_s3_bucket_cors_configuration.files` o'zgaradi) → `tofu apply`.
3. Serverda `/etc/lg/production.env`: `APP_DOMAIN`, `SITE_DOMAIN`, `LEGACY_DOMAIN`; `apps1-edge` `nginx.conf`dagi ikkala map'ga yangi domenlar.
4. GitHub: `gh variable set APP_DOMAIN --env production --body app.<domen>` (smoke-test manzili).
5. Prod deploy (`CD — Production (VPS — Contabo)`, workflow_dispatch). Bot ishga tushganda webhook va menyu tugmasini
   yangi `APP_DOMAIN` bilan o'zi qayta ro'yxatdan o'tkazadi; Caddy yangi hostlar uchun sertifikat oladi.
6. BotFather → `/myapps` → Mini App URL'ini `https://app.<domen>/app/` ga o'zgartiring (`t.me/<bot>/app?startapp=…` havolalari uchun).
7. Tekshiruv: `curl -sI https://app.<domen>/api/health/ready` → 200; `curl -sI https://<eski-host>/x` → 308 `app.<domen>/x`;
   `curl -sI https://<domen>` → 200 (sayt), `curl -s https://<domen>/sitemap.xml` → XML.
8. Google Search Console → Sayt xaritalari: `https://<domen>/sitemap.xml` ni qayta yuboring; URL tekshiruvi → "Indekslashni so'rash".
