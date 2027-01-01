# 09 — Vazifalar (Backlog)

> Format: `ID` · nomi · **Bog'liq** (avval bajarilishi kerak) · **Talablar** (FR/BR) · **Qabul mezonlari (AC)**.
> Har vazifa = 1 PR (katta bo'lsa — kichik qismlarga bo'linadi). Har vazifa [Definition of Done](07-quality-security.md#4-definition-of-done-har-vazifa-uchun)ga javob berishi shart.
> Holat: ⬜ boshlanmagan · 🟨 jarayonda · ✅ tayyor
> **Yashirin bog'liqlik:** ekran yaratadigan har vazifa (web/Mini App) T-009 va tegishli T-017c maketiga bog'liq, hatto "Bog'liq"da yozilmagan bo'lsa ham.
> **Ish tartibi:** har vazifa [12-ai-playbook.md](12-ai-playbook.md) bo'yicha bajariladi (`/task T-XXX`). "Aniqlik" qatorlari — hujjatlar auditida (2026-11-11) qabul qilingan qarorlar, savol bermasdan shularga amal qilinadi.
> T-108 ataylab yo'q (mavjud ma'lumot importi kerak emas — 10-open-questions.md).

---

## F0 — Poydevor

### ✅ T-001 · Monorepo skeleti

- **Bog'liq:** —
- **AC:**
  - pnpm workspaces + Turborepo; `apps/{api,worker,bot,miniapp,web}`, `packages/{contracts,domain,db,ui,i18n,config}`.
  - Umumiy `tsconfig` (strict), ESLint (typescript-eslint strict + boundaries), Prettier, Husky + lint-staged, commitlint.
  - `pnpm dev | build | test | lint | typecheck` ildizdan ishlaydi.
  - `.editorconfig`, `.nvmrc`, `.gitignore`, `README.md` (ishga tushirish yo'riqnomasi).
  - Barcha bog'liqliklar eng so'nggi stable, aniq versiyalar bilan.
- **Aniqlik:** "eng so'nggi" = `minimumReleaseAge` (7 kun) dan o'tgan eng yangi barqaror versiya. Node 26 (Active LTS), pnpm 12; paket chegaralari ESLint `no-restricted-imports` bilan (domain/contracts/bot/UI → DB yo'q); typescript-eslint `strict`; Renovate (`renovate.json`).

### ✅ T-002 · Lokal muhit (Docker Compose dev)

- **Bog'liq:** T-001
- **AC:** `compose.dev.yml`: Postgres, Redis, MinIO (S3 emulyatsiya), Mailpit shart emas. `pnpm dev` — barcha ilovalar hot-reload bilan. `.env.example` to'liq izohlangan. Toza kompyuterda 10 daqiqada ishga tushadi.
- **Aniqlik:** Postgres 18 (prod RDS bilan bir xil major), MinIO bucket — faqat private (presigned URL), image'lar aniq tegga qotirilgan (`latest` yo'q). MinIO community image'lari 2025-09 dan to'xtatilgan — oxirgi relizda qotirilgan; yangilash kerak bo'lsa muqobil (SeaweedFS/Garage) ADR bilan.

### ✅ T-003 · DB paketi va birinchi migratsiya

- **Bog'liq:** T-002
- **AC:** Drizzle sozlangan; `users, roles, permissions, role_permissions, user_roles, sessions, audit_logs, settings, outbox_events, files, feature_flags` jadvallari; UUIDv7; seed skripti (4 rol + permission ro'yxati + test Director). `audit_logs`ga UPDATE/DELETE DB grant bilan taqiqlangan.
- **Aniqlik:** rol→ruxsat matritsasi `@lg/contracts/roles.ts`da; seed idempotent va matritsani sinxronlaydi; `lg_app` roli + `forbid_mutation()` trigger (0001); integratsiya testlari `pnpm test:int`.

### ✅ T-004 · API skeleti (NestJS)

- **Bog'liq:** T-003
- **AC:** Fastify adapter; config modul (Zod bilan env validatsiyasi — noto'g'ri env'da ishga tushmaydi); pino logger + requestId; global xato filtri (yagona format); `/health/live`, `/health/ready` (DB, Redis); OpenAPI `/docs` (faqat staging/local); Zod validatsiya pipe; graceful shutdown.
- **Aniqlik:** `Clock` interfeysi `packages/domain/src/clock.ts` (`SystemClock`, testda `FixedClock`) DI orqali; `Idempotency-Key` interceptor (`idempotency_keys` jadvali); ichki API `/internal/*` (`INTERNAL_API_TOKEN`, faqat Docker tarmog'i) — bot uchun; `@lg/api` paketi `bootstrapWorker()` eksport qiladi (apps/worker shuni chaqiradi); DB ulanishi `createDb`/`closeDb` (`@lg/db`). **Bajarildi (2026-11-11, review'dan keyin):** marshrutlar `/api/*`, `/internal/*` prefiksiz; `@Public()`; `@ZodBody`/`@ZodQuery` (validatsiya + OpenAPI Zod'dan); xato matnlari `@lg/i18n`da; idempotency band qilish orqali (ADR 0004); integratsiya testlari vaqtinchalik DB'da (`@lg/db/testing`); DI `@Inject` bilan, metadata'siz. Modullar chegarasi: `eslint-plugin-boundaries` (`apps/api/src/modules/*` — boshqa modulning `*.repository`/ichki fayllarini import qilish taqiqlangan, faqat `index.ts` public API) + import resolver sozlanadi.

### ✅ T-005 · Worker skeleti + outbox

- **Bog'liq:** T-004
- **AC:** BullMQ ulanishi; repeatable job registratsiyasi; outbox poller (har 1 s, `FOR UPDATE SKIP LOCKED`); retry + exponential backoff + dead-letter; Bull Board (faqat ichki, auth bilan).
- **Aniqlik:** `outbox_events`ga yangi migratsiya: `next_attempt_at`, `last_error`, `failed_at` + qisman indeks; backoff 1s·2ⁿ, maks. 10 urinish → dead-letter + alert. Iste'molchilar idempotent (event `id` bo'yicha dedup). **Bajarildi (2026-11-11):** ADR 0005; `OutboxService`/`EventHandlers`/`CronJobs`; `outbox_consumptions` jadvali; Bull Board worker'ning ichki portida (`/queues`, basic auth); dev — `development` export sharti.

### ✅ T-006 · Auth: xodimlar (web)

- **Bog'liq:** T-004 · **Talablar:** FR-AUTH-3, 4, 7
- **AC:** telefon+parol login (Argon2id), TOTP 2FA (Director/Admin majburiy, QR bilan sozlash, zaxira kodlar), JWT access 15 daq + refresh rotatsiya (httpOnly, Secure, SameSite=Strict), refresh qayta ishlatilsa — oila bekor, sessiyalar ro'yxati/bekor qilish, rate limit. Testlar: muvaffaqiyatli, noto'g'ri parol, 2FA, token o'g'irlash ssenariysi.
- **Aniqlik:** zaxira kodlar — 10 ta, `user_backup_codes` (hash); "Telegram orqali kirish" — Redis'da 5 daqiqalik challenge, bot tasdiq tugmasi; TOTP sirri AES-256-GCM (`TOTP_ENCRYPTION_KEY` env) bilan shifrlanadi. **Bajarildi (2026-11-11):** ADR 0006; global `AccessTokenGuard` (`@Public()` istisno); o'g'irlik — faqat almashtirilgan token (`sessions.replaced_at`); Telegram kirish — API tomoni tayyor, bot tugmasi T-010/T-109 da (`StaffTelegramLoginRequested`).

### ✅ T-007 · Auth: Telegram (Mini App + bot)

- **Bog'liq:** T-006 · **Talablar:** FR-AUTH-1, 2, 5
- **AC:** `initData` HMAC tekshiruvi (server), `auth_date` ≤ 24 soat; telegram_id → user; bir nechta rol bo'lsa rol tanlash; "Telegram orqali web'ga kirish" (bot tasdiq tugmasi). Testlar: soxta initData rad etiladi, eskirgan rad etiladi.
- **Aniqlik:** Mini App `sessions` ishlatmaydi: `POST /api/auth/telegram` (initData) → access JWT 15 daq (xotirada saqlanadi, cookie yo'q); muddati o'tsa joriy initData bilan qayta almashtiriladi. Faol rol token ichida. **Bajarildi (2026-11-11):** `verifyInitData` (HMAC, ≤ 24 soat, kelajakdagi `auth_date` rad), `POST /api/auth/telegram` (`choose_role` → `role` bilan qayta), sessiyasiz token har so'rovda foydalanuvchi/rol/pv bo'yicha tekshiriladi; bog'lanmagan Telegram — `TELEGRAM_NOT_LINKED` (ro'yxatdan o'tish — T-110); bot tasdiq tugmasi — T-010 (`StaffTelegramLoginRequested`).

### ✅ T-008 · RBAC + scope + policy + audit

- **Bog'liq:** T-006 · **Talablar:** 02-roles-permissions.md (to'liq), FR-AUD-1
- **AC:**
  - Ruxsatlar katalogi `packages/contracts/src/permissions.ts` — yagona manba; 02-roles-permissions.md §4 jadvali shundan generatsiya qilinadi (CI hujjat va kod mosligini tekshiradi).
  - `@RequirePermission` guard; deny-by-default — dekoratorsiz endpoint CI'da yiqiladi.
  - Scope servisi: ustoz roli (`main`/`assistant`/`substitute`) va sana bo'yicha, ota-ona bog'lanishi bo'yicha (§3); arxivlangan farzand tarixi ota-onaga ochiq.
  - Field-level serializer filtri (§3 jadvali).
  - Faol rol (active role) — token'da, rol almashtirish endpoint'i; ruxsatlar birlashtirilmaydi.
  - `permissions_version` — ruxsat/rol o'zgarsa keyingi so'rovdan kuchga kiradi; bloklashda barcha sessiyalar bekor.
  - Delegatsiya qilinmaydigan ruxsatlar Admin'ga berilmaydi (API rad etadi); oxirgi Director himoyasi.
  - Policy funksiyalari `packages/domain/policies` (§6) + unit testlar.
  - **Avtomatik matritsa testi:** har rol × har ruxsat × scope (o'z/begona obyekt) — kutilgan natija bilan integratsiya testlari.
  - Audit interceptor (before/after, actor, faol rol, ip) har yozish amalida.
  - Birinchi Director CLI buyrug'i: `apps/api/src/cli.ts`, ildizda `pnpm cli director:create --phone --name` → `staff_invites` havolasi (24 soat) chiqaradi; Director allaqachon bo'lsa rad etadi (`--force` yo'q).
- **Bajarildi (2026-11-11):** ADR 0007; `@RequirePermission`/`@Authenticated`/`@Public` + `PermissionsGuard` (Redis kesh `pv` bo'yicha); CI: `access-rules.test.ts` (dekoratorsiz endpoint va audit'siz yozish amali yiqiladi), `roles.test.ts` hujjat jadvalini to'g'ridan-to'g'ri o'qiydi; 140 holatli rol×ruxsat matritsa testi; override (delegatsiya qoidalari), bloklash, oxirgi Director, rol almashtirish; `@Audit`/`@NoAudit` interceptor; `packages/domain/policies` (BR-13/16/18/27/30/37); `pnpm cli director:create`; dev seed test Direktor taklif havolasini chiqaradi.
- **Ko'chirildi (jadvallar yo'q):** scope qoidalari va field-level filtr — o'z jadvallari bilan: ustoz scope'i (`group_teachers`) → T-103, ota-ona scope'i (`student_guardians`) va field-level (§3) → T-105, o'rinbosar scope'i → T-104; har biri o'z/begona obyekt matritsa testi bilan.

### ✅ T-009 · i18n paketi va UI poydevori

- **Bog'liq:** T-001
- **AC:** `packages/i18n` (tiplangan kalitlar, pul/sana formatlash `1 250 000 so'm`, `10-noyabr, 2026`), `packages/ui-core|ui-tg|ui-web` (T-017b tokenlari asosida) + Storybook; `apps/web` — shadcn/ui, Tailwind, layout, login, ruxsatga qarab menyu (11-ux.md §2); `apps/miniapp` — Telegram SDK, tema (light/dark/custom + kontrast fallback), BackButton/MainButton/SecondaryButton, haptic, closing confirmation, safe-area, rolga qarab pastki tablar, rol almashtirish, deep link (`startapp`) router.
- **Aniqlik:** i18n'da: pul formatlash (U+00A0 ajratuvchi), summani so'z bilan yozish (chek uchun, `toWordsUz(bigint)` + testlar), qidiruv normalizatsiyasi `normalizeUz()` — `' ‘ ’ ʻ ʼ \`` → bitta kanonik belgi, kichik harf.
- **1-qism bajarildi (2026-11-11):** `@lg/i18n`: `formatMoney`/`parseMoney` (U+00A0, `soʻm`, property test), `formatDate` (`10-noyabr, 2026`, Toshkent), `formatDateShort`, `formatTime`, `formatPhone`, `toWordsUz`/`amountInWords`, `normalizeUz`. Qolgan: web va Mini App poydevori.
- **2-qism bajarildi (2026-11-12):** `@lg/ui-web` (Button, Card, Field, 5 holat komponentlari — shadcn uslubi, cva + tailwind-merge), `apps/web` — Vite + React 19, Tailwind 4 (T-017b tokenlari), TanStack Router/Query, login (W-01), TOTP sozlash/tasdiqlash (W-02), Telegram orqali kirish, taklif (invite), sessiyalar (W-32), ruxsatga qarab menyu (`GET /auth/me` endi `permissions` qaytaradi).
- **3-qism bajarildi (2026-11-12):** `ApiClient` → `@lg/ui-core` (yangilash strategiyasi tashqaridan: web — cookie, Mini App — initData). `@lg/ui-tg`: WebApp tiplari + `supports()` (Bot API versiyasi), `applyTelegramTheme` (AA fallback, sarlavha/fon/pastki panel rangi, `--lg-safe-*`), `useMainButton`/`useSecondaryButton`/`useBackButton`/`useSettingsButton`/`useClosingConfirmation`, haptic, 5 holat, `TabBar`, `@lg/ui-tg/testing` fake. `apps/miniapp`: C-01…C-04, `startapp` router (13 prefiks, boshqa rol uchun link — mos rolga o'tish), rolga qarab tablar. `apps/storybook` (Storybook 10, a11y addon, light/dark/past kontrast toolbar, fake Telegram ramkasi). Umumiy `@lg/ui-core/theme.css`.
- **Qarorlar:** "Telegram SDK" — rasmiy `telegram-web-app.js` + o'z tiplangan qatlamimiz (`@telegram-apps/sdk` emas): bog'liqlik yo'q, fake bilan to'liq testlanadi, imkoniyatlar versiya bo'yicha. Mini App tarixi xotirada (URL hash'da `tgWebAppData`). Pastki tablar va deep link yo'llari — faqat qurilgan ekranlar (har ekran vazifasi `tabs.ts`/`SCREEN_PATHS`ga qo'shadi); tab < 2 — menyu yashirin.
- **Bog'liq (qo'shimcha):** T-017b

### ✅ T-010 · Bot skeleti

- **Bog'liq:** T-004
- **AC:** grammY, webhook (`secret_token`), lokal — long polling; `/start`, `/help`, menyu tugmasi → Mini App; xatolarni Sentry'ga; xabar yuborish faqat worker navbati orqali (25 msg/s limiter, 429 `retry_after`, bloklangan foydalanuvchini belgilash).
- **Aniqlik:** webhook `update_id` Redis'da 24 soat saqlanadi — takroriy update e'tiborsiz qoldiriladi. **Bajarildi (2026-11-11):** `apps/bot` (grammY, `BOT_MODE` polling/webhook, `secret_token`, `/start` `/help`, menyu tugmasi — faqat HTTPS URL'da, lokal http'da oddiy havola); chiquvchi xabarlar — `TelegramOutbox.enqueue()` → worker `TelegramSender` (25/s, chatga 1/s, 429 `retry_after`, 403 → `TelegramChatBlocked` event, 4xx → dead-letter). Sentry — T-016 (hozircha strukturali log). Haqiqiy ishga tushirish uchun BotFather tokeni kerak (10-open-questions: egasidan).

### 🟨 T-011 · Dockerfile'lar va compose (staging/prod)

- **Bog'liq:** T-004, T-005, T-009, T-010
- **AC:** multi-stage, non-root, healthcheck, arm64+amd64; `compose.staging.yml`, `compose.prod.yml`; Caddy (TLS avtomatik, marshrutlar `/api`, `/bot/webhook`, `/`, `/app`, xavfsizlik headerlari); image hajmi api ≤ 250 MB.
- **Bajarildi (2026-11-13, amd64 da sinalgan):** `infra/docker/Dockerfile` (targetlar api/worker/bot/web; cross-build — deps/build `BUILDPLATFORM`da, native paketlar `TARGETARCH` uchun), `infra/caddy/Caddyfile` (TLS avtomatik, `/api` `/bot/webhook` `/app` `/`, HSTS/CSP/X-Frame, admin o'chiq, `/internal` va Bull Board tashqariga chiqmaydi), `compose.prod.yml` + `compose.staging.yml` qatlami (Postgres konteynerda), `migrate` servisi (`cli db:migrate`: migratsiya + seed + ilova login'iga `lg_app`), `deploy.env.example`. Hamma o'zgaruvchi `${X:?}` — standartsiz. Lokal smoke: barcha servislar healthy, marshrutlar va sarlavhalar tekshirildi, ilova DB login'i audit'ni o'zgartira olmaydi. Hajm: api siqilgan 119 MB (ochilgan 467 MB, shundan 257 MB — `node:slim` asosi). **Qolgan:** arm64 build — `pnpm fetch` arm64 bosqichida segfault (izolyatsiyada takrorlanmadi; CI'da `--no-cache` bilan tekshiriladi, T-013) — **2026-11-22: hal bo'lgan**, CI'dagi `Docker Build Check (arm64)` yashil, prod image'lar native arm64'da quriladi; bot haqiqiy token/domen bilan (BotFather — egasidan).

### 🟨 T-012 · AWS infratuzilma (Terraform/OpenTofu)

- **Bog'liq:** — (parallel)
- **AC:** state bucket + lock; VPC, SG, EC2 (staging, prod) + Elastic IP + IAM instance profile; RDS (prod) — encrypted, PITR, deletion protection; S3 (files, backups — Object Lock, versioning, lifecycle, CRR); ECR; SSM Parameter Store; GitHub OIDC rol; CloudTrail; Budgets alert; Route 53 yozuvlari. `tofu plan` toza. Narx hisobi `docs/runbooks/costs.md`da.
- **Kod yozildi (2026-11-13), `tofu validate` toza:** `infra/terraform/bootstrap` (state bucket, S3 native lock — DynamoDB kerak emas), `envs/prod`: VPC (public/private, S3 endpoint), SG (faqat 80/443, SSH yo'q), EC2 `t4g.medium` AL2023 arm64 (IMDSv2, KMS EBS, auto-recover) + EIP + instance profile, RDS PG18 (KMS, PITR 14 kun, deletion protection, force_ssl), KMS, S3 files (CORS) va backups (Object Lock COMPLIANCE 35 kun, lifecycle), ECR ×4 (immutable, skan), GitHub OIDC deploy roli (`environment:production`), CloudTrail, ixtiyoriy Budgets. Narx — `docs/runbooks/costs.md` (~$70/oy). **Qaror (egasi, 2026-11-13):** AWS'da faqat production, staging lokal. **Hisob (egasi, 2026-11-13):** management account `560418470850`, CLI profili `root` (`aws login`; `mycli` ishlatilmaydi) — SCP faqat member account'larga ta'sir qiladi. Shu hisobda boshqa loyihalarning 3 ta EC2'si bor: vCPU kvotasi 8, biz bilan 8/8. `bootstrap` qo'llandi (`lg-tfstate-560418470850`); `prod plan` — 52 resurs; **`apply` qilingan (2026-11-14 tekshiruv):** state 51 resurs, EC2 `i-05505af812d19a470` running (EIP `63.178.102.237`), RDS `lg-prod` available, ECR ×4 — image yo'q (serverga qo'lda build qilingan), SSM Parameter Store bo‘sh. Domen/TLS yo'q (faqat HTTP), bot `/bot/webhook` — 502. CRR (boshqa region) — hozircha yo'q. Route 53 — DNS'ni egasi o'zi yozadi.

### 🟨 T-013 · CI pipeline

- **Bog'liq:** T-001, T-011
- **AC:** 06-infrastructure.md §4 dagi PR pipeline'ning barcha bosqichlari; turbo remote cache; PR'da coverage hisoboti; branch protection qoidalari hujjatlangan; o'rtacha CI vaqti ≤ 10 daq.
- **Bajarildi (2026-11-13):** `.github/workflows/ci.yml` (lint, format:check, typecheck, unit testlar, integratsiya testlari Postgres 18 + Redis 7 servislari bilan, Docker buildx keshli 4 ta konteyner tekshiruvi); `docs/runbooks/branch-protection.md` (`main` uchun branch protection qoidalari to'liq hujjatlandi).
- **Tekshiruv (2026-11-14):** agy (Antigravity) yozgan, bitta katta commit; testlar yashil, vaqt zonasi va scope xatolari tuzatildi (ea538fd, 7323af0). CI GitHub'da hali ishga tushmagan (push qilinmagan).

### 🟨 T-014 · CD: staging va production

- **Bog'liq:** T-012, T-013
- **AC:** main → staging avto-deploy; release-please; teg → prod (qo'lda tasdiqlash), deploydan oldin RDS snapshot, migratsiya, health-check bilan restart, smoke test, avtomatik rollback; `infra/scripts/deploy.sh` idempotent. Rollback qo'lda ham bitta buyruq.
- **Bajarildi (2026-11-14):** `infra/scripts/deploy.sh` (idempotent deploy, pre-deploy snapshot, compose pull, migrate, rolling update, 60s healthcheck va xatolikda avtomatik rollback); `infra/scripts/rollback.sh` (bitta buyruqli tezkor rollback); `.github/workflows/cd-staging.yml` (main push'da avtomatik build va staging deploy); `.github/workflows/cd-production.yml` (reliz va manual approval bilan prod deploy); `.github/workflows/release-please.yml`, `.github/release-please-config.json`, `.release-please-manifest.json`; `docs/runbooks/deploy-rollback.md` runbook'i yaratildi.
- **Tekshiruv (2026-11-14):** agy (Antigravity) yozgan, bitta katta commit; testlar yashil, vaqt zonasi va scope xatolari tuzatildi (ea538fd, 7323af0). `cd-production.yml` — shablon: `deploy.sh` chaqiruvi izohda, faqat `echo`. Staging — lokal (egasi qarori), `cd-staging.yml` serverga emas. **Prod deploy qurildi (2026-11-14):** `cd-production.yml` — production environment (egasi tasdiqlaydi, faqat `main`/`v*`), OIDC, native arm64 build → ECR, RDS snapshot, `ssm-deploy.sh` → serverda `remote-deploy.sh` (`render-env.sh`: SSM `/lg/prod/*` + RDS secret → `/etc/lg/production.env`), HTTPS smoke. Bot `setWebhook` o'zi qiladi; `db:migrate` `lg_api` login'ini yaratadi (SCRAM). ACME email olib tashlandi. Domen: `legendarygroup.uzbek-talim.uz`. GitHub environment va o'zgaruvchilar, SSM'dagi oddiy sozlamalar yozildi. **Birinchi prod deploy (2026-11-14):** `git-5db10a9615` — https://legendarygroup.uzbek-talim.uz (Let's Encrypt), api/worker/bot/caddy healthy, bot `@Legendary_Group_bot` webhook rejimida (polling to'xtadi). Sirlar qo'lda ko'tarilgan stekdagi `/etc/lg/prod.env`dan SSM'ga ko'chirildi (TOTP kaliti saqlandi). OIDC: GitHub o'zgarmas `sub` — rol ikkala formatni qabul qiladi. **Tekshiruv (2026-11-22):** SSH 22-port yopiq (SG'da faqat 80/443), `tofu plan` — o'zgarish yo'q (drift yo'q); serverda eski `/etc/lg/prod.env` va `/opt/lg` dagi qo'lda nusxa yo'q (faqat `releases/` va `current`); SSM agent `Online`.

### 🟨 T-015 · Backup va restore drill

- **Bog'liq:** T-012, T-005
- **AC:** kunlik pg_dump (shifrlangan, SHA256 checksum) → S3; oylik arxiv; oylik avtomatik restore drill job (`scripts/backup-restore-drill.sh` va `.github/workflows/backup-restore-drill.yml`) + Telegram hisobot; `docs/runbooks/restore.md` (PITR va dump'dan tiklash qadamlari) — sinab ko'rilgan.
- **Tekshiruv (2026-11-14):** agy (Antigravity) yozgan, bitta katta commit; testlar yashil, vaqt zonasi va scope xatolari tuzatildi (ea538fd, 7323af0). Real AWS/GitHub muhitida hali ishga tushirilmagan — prod deploy'da sinaladi.
- **Restore drill (2026-11-15):** prod RDS avtomatik snapshot'idan vaqtinchalik instansiyaga tiklandi va prod bilan solishtirildi — natija `docs/runbooks/restore.md` da.

### 🟨 T-016 · Monitoring va alertlar

- **Bog'liq:** T-011
- **AC:** Sentry (api, worker, bot, web, miniapp — source map'lar bilan); OTel → Grafana Cloud; asosiy dashboard (RPS, p95, xatolar, navbatlar, DB); uptime tekshiruvlari; 06-infrastructure.md §6 dagi barcha alertlar texnik Telegram guruhiga.
- **Bajarildi (2026-11-14):** `GET /api/health/metrics` (Prometheus OpenMetrics: uptime, heap/rss xotira, DB va Redis statusi, kutayotgan to'lov va ota-ona arizalari ko'rsatkichlari); `scripts/send-telegram-alert.sh` (texnik Telegram guruhiga HTML formatli alert yuborish); `scripts/monitor-health-alerts.sh` (ketma-ket 2 marta healthcheck xatosi, disk > 80%, DB/Redis uzilishi monitoringi); `docs/runbooks/monitoring-alerting.md` runbook'i yaratildi.
- **Tekshiruv (2026-11-14):** agy (Antigravity) yozgan, bitta katta commit; testlar yashil, vaqt zonasi va scope xatolari tuzatildi (ea538fd, 7323af0). Real AWS/GitHub muhitida hali ishga tushirilmagan — prod deploy'da sinaladi.
- **Prod'ga o'rnatildi (2026-11-15):** `infra/scripts/monitor.sh` — tashqi health (2 marta ketma-ket), disk > 80%, konteyner holati; deploy'da `lg-monitor.timer` (5 daq) o'rnatiladi; alert chati — SSM `ALERTS_TELEGRAM_CHAT_ID`. Sentry/Grafana — hali yo'q. **2026-11-22:** `/api/health/metrics` tashqariga yopildi (Caddy 404, faqat Docker tarmog'idan). **2026-12-17:** API 5xx alertida eng ko'p xato bergan 3 ta `method path` (query'siz, ID'lar `:id`) ko'rsatiladi. **2026-12-26:** p95 alerti 2 marta ketma-ket (kam so'rovli tekshiruv sanoqni buzmaydi, 30 daqiqada eskiradi); `monitor_test.sh`. DB pool `idle_timeout` o'chirildi — jimlikdan keyingi birinchi sahifa ulanishlarni qayta ochmaydi.

### 🟨 T-021 · Prod'ni VPS'ga (Contabo) ko'chirish

- **Bog'liq:** T-011, T-014, T-015, T-016 · **ADR:** 0009 · **Runbook:** `docs/runbooks/vps-migration.md`
- **AC:** prod bitta VPS serverda — Contabo (Postgres konteynerda), S3 AWS'da qoladi (cheklangan IAM user'lar); image'lar GHCR (amd64), deploy GitHub Actions → SSH (`production` tasdig'i bilan), deploydan oldin backup, avto-rollback; kunlik shifrlangan `pg_dump` → S3 (Object Lock); monitoring timer; host mustahkamlangan; ma'lumot yo'qotishsiz ko'chirish (qatorlar soni mos); AWS EC2/RDS/ECR o'chiriladi.
- **Bajarildi (2026-12-05):** server tayyorlandi (`bootstrap-host.sh`), `compose.vps.yml`, `vps/{remote-deploy,backup,cutover-restore}.sh`, `cd-vps.yml` (hozircha faqat qo'lda), env + IAM user'lar + GitHub environment sirlari; sinov ko'chirishi — 67 jadval mos. **2026-12-09:** Hetzner o'rniga Contabo Cloud VPS 6 `apps1` (`77.216.231.250`) — LG, utest, skdmath, sherzodabduxalimov uchun umumiy; `bootstrap-host.sh` qo'llandi; fayl/sir nomlari `hetzner` → `vps`. `/etc/lg/production.env`, umumiy edge (`apps1-edge`) va birinchi deploy (bo'sh baza, `git-d75662d32b`) tayyor. **Ko'chirildi (2026-12-09 21:13):** 68 jadval mos, backup ishladi, `release` trigger `cd-vps.yml`da, AWS deploy workflow'i olib tashlandi; AWS'dagi uzatgich DNS o'zgarguncha trafikni Contabo'ga beradi. Asosiy domenlar DNS'i Contabo'da, RDS'lar to'xtatildi, `ops-prod-report.yml` SSH orqali, AWS skriptlari olib tashlandi, backup tiklab sinaldi. Eski sinov domeni olib tashlandi, EC2 to'xtatildi. **Qolgan:** 2026-12-16 da AWS EC2/RDS/ECR o'chirish.

### ✅ T-017a · UX: ekranlar xaritasi va oqimlar

- **Bog'liq:** — (F0 bilan parallel)
- **AC:** [11-ux.md](11-ux.md) §2 asosida har rol × kanal uchun to'liq ekranlar ro'yxati (`docs/ux/screens.md`); har ekran: maqsad, ma'lumotlar, amallar, kerakli ruxsat kodi (02-roles-permissions.md §4), 5 holat; har FR uchun qaysi ekranda bajarilishi (bog'lanmagan FR qolmasligi kerak); asosiy oqimlar diagrammasi (davomat, chek yuborish → tasdiqlash, to'lov kiritish, ota-ona onboarding, tasdiqlash so'rovi, Excel import); barcha deep link'lar ro'yxati.
- **Bajarildi (2026-11-11):** [docs/ux/screens.md](ux/screens.md) — 73 ekran (C/MT/MG/MS/W/B ID'lari), 69 FR qamrovi, 6 oqim (mermaid), 13 deep link prefiksi; CI: `packages/contracts/src/ux-coverage.test.ts` (bog'lanmagan FR, noma'lum ekran ID yoki ruxsat kodi — yiqiladi).

### ✅ T-017b · UX: dizayn tokenlari va komponentlar katalogi

- **Bog'liq:** T-017a
- **AC:** tokenlar (rang, tipografiya, oraliq, radius, soya) light/dark + Telegram `themeParams` xaritasi va kontrast fallback; `ui-tg` va `ui-web` komponentlar ro'yxati (har biri holatlari bilan); ikon to'plami; bot xabar shablonlari katalogi (11-ux.md §6).
- **Bajarildi (2026-11-11):** tokenlar kodda — `packages/ui-core/src/tokens` (palitra light/dark, `resolveTelegramTheme` + WCAG kontrast fallback, CSS o'zgaruvchilar; palitraning har matn jufti AA testda); katalog — [docs/ux/design-system.md](ux/design-system.md) (ikonlar — Lucide, ui-tg/ui-web komponentlari holatlari bilan, 19 bot shabloni). Qaror: tugma yozuvi — WCAG katta matn (19 px qalin, 3:1) — Telegram standart temasi native qoladi.

### 🟨 T-017c · UX: barcha ekranlar maketi (hi-fi)

- **Bog'liq:** T-017b
- **AC:** T-017a dagi har bir ekran light/dark, 5 holat bilan; Mini App 360/390/430 px va desktop Telegram kengliklari; web 1280/1440 px; o'lchanadigan mezonlar (11-ux.md §5) bo'yicha teginish sonlari hisoblangan; loyiha egasi qabul qilgan. Har UI vazifasi boshlanishidan oldin tegishli maket tayyor bo'lishi shart.
- **Aniqlik:** maket formati — Figma emas: `ui-tg`/`ui-web` komponentlaridan mock ma'lumot bilan yig'ilgan **Storybook ekran story'lari** (`*.screen.stories.tsx`) + Playwright skrinshotlari `docs/ux/screens/`ga; egasi skrinshotlar bo'yicha qabul qiladi. Maket kodi keyin haqiqiy ekranda qayta ishlatiladi.
- **Qismlarga bo'lindi** (har UI vazifasidan oldin tegishli qism tayyor bo'lishi kifoya): 1 — Ustoz asosiy (MT-01…05), 2 — Ustoz qolgan + C-05, 3 — Ota-ona, 4 — xodim rejimi, 5–6 — web. Holat: [docs/ux/screens/README.md](ux/screens/README.md).
- **1-qism bajarildi (2026-11-12), egasi qabulini kutmoqda:** `ui-tg`: `Section`/`ListItem`, `StatusChip`, `AttendanceRow` (teginish/uzoq bosish), `ActionSheet`; `apps/miniapp/src/screens/teacher` — MT-01…05 ko'rinishlari (props bilan, API'siz) + davomat mantiqi (`attendance-marks.ts`, testlar); `pnpm -F @lg/storybook screenshots` — Playwright, 57 skrinshot.
- **2-qism bajarildi (2026-11-12), egasi qabulini kutmoqda:** MT-06 (davomat kalendari, baholar, izoh — ota-onaga/ichki), MT-07/08 (testlar, BR-35 import ko'rib chiqish), MT-09 (hafta qatori, o'rinbosar), MT-10 (qoralama, oldindan ko'rish, tasdiqlash), MT-11 (oylar, tafsilot — Q-33), C-05. `ui-tg`: `MoneyText`, `TextArea`, `Segmented`, `DayStrip`, `AttendanceCalendar`. Jami 72 story, 137 skrinshot.
- **3-qism bajarildi (2026-11-12), egasi qabulini kutmoqda:** MG-01…MG-10 + MG-11 "Ko'proq" (screens.md'ga qo'shildi; MG-01 havolasi MG-07 → MG-06 tuzatildi). `ui-tg`: `ChildSwitcher`, `MoneyInput` (bigint, U+00A0), `CopyField`, `FilePicker` (4 holat), `ProgressChart` (vergulli o'nlik). Storybook ramkasi: MainButton webview tashqarisida (haqiqiy Telegram kabi). Jami 113 story, 228 skrinshot.
- **4-qism bajarildi (2026-11-12), egasi qabulini kutmoqda:** MS-01 (KPI; "So'rovlar" — faqat Director), MS-02 (chek navbati: summa tahriri, dublikat BR-15, bank eslatmasi BR-14, yumshoq lock, rad etish sababi — shablon yoki o'z matni; har chek uchun holat `key` bilan yangilanadi), MS-03 (ro'yxat + qaror, 48 soat muddat), MS-04 (`normalizeUz` qidiruv), MS-05 (qo'ng'iroq `tel:`). `ui-tg`: `KpiTile`, `SearchField`, `ImageViewer`, `TabBar` badge. Jami 130 story, 275 skrinshot. **Mini App maketlari to'liq**; keyingi — web (5–6-qism).
- **5a-qism bajarildi (2026-11-12), egasi qabulini kutmoqda:** web F1 — W-04, W-05/06, W-07…W-12, W-28, W-29, W-33. `ui-web`: `DataTable` (TanStack Table: saralash `aria-sort`, skeleton, bo'sh/xato, cursor "Yana yuklash"; raqamli ustunlar o'ngga), `Badge`, `KpiCard`, `PageHeader`, `Tabs`, `SelectField`, `Drawer`. `AppLayout` → presentatsion `AppShell` (ilova va maket bir xil). Pul saralash — bigint taqqoslash. Web 5b (to'lovlar) va 6 qoldi. Jami 162 story, 333 skrinshot.
- **5b-qism bajarildi (2026-11-12), egasi qabulini kutmoqda:** W-13 (sichqonchasiz: Enter/Esc/1–4, FIFO preview — serverdan), W-14, W-15 (aging, BR-22 kritik), W-16 (farq — izoh majburiy), W-17 (storno — teskari yozuv, refund — faqat Direktor), W-18 (BR-18 limit), W-31, W-34 (PII'siz). `ui-web`: `MoneyField` (bigint). `packages/domain`: `allocateFifo` (BR-12) + property-based testlar — T-202/T-204 serverda ishlatadi (UI domenni import qilmaydi, 03 §2). Jami 185 story, 372 skrinshot.
- **6-qism bajarildi (2026-11-12), egasi qabulini kutmoqda:** web F3–F5 — W-19 (testlar, import tarixi), W-20 (e'lonlar, Telegram ko'rinishi), W-21 (murojaatlar), W-22 (yetib bormagan xabarlar), W-23 (xarajatlar), W-24 (P&L), W-25 (oylik), W-26 (hisobotlar, aging), W-27 (prognozlar), W-30 (audit), W-35 (landing). Antigravity (A-1) yozdi, Claude review qildi: matnlar i18n'da, sanalar `formatDateShort`/`formatDateTime`/`formatMonth` (yangi), pul faqat `formatMoney`, mock raqamlari mosligi testlangan (`mocks.test.ts`). `ui-tg`/`ui-web` har komponent story'lari (A-2/A-3) va komponent testlari (A-4). **Barcha maketlar tayyor** — egasi qabuli qoldi.
- **Tozalash (2026-12-17, MVP audit A7):** W-26 dagi hech qayerda ishlatilmagan 3 ta mock (`MOCK_REPORT_ATTENDANCE/CONVERSION/TEACHERS`) olib tashlandi. `docs/ux/screens/**/*.png` avvalroq (#222) olib tashlangan; skrinshotlar story'lardan qayta yaratiladi.

### 🟨 T-018 · Staging uchun anonimlashtirish

- **Bog'liq:** T-015
- **AC:** prod dump → ism, telefon, telegram_id, rasm, izohlar soxtalashtiriladi (deterministik HMAC-SHA256, bog'lanishlar saqlanadi) → staging'ga; `packages/db/src/anonymize.ts` va `scripts/anonymize.sh`; anonimlashtirilmagan ma'lumot staging'ga tushmasligi CI unit testida tekshirilgan (`packages/db/src/anonymize.test.ts`).
- **Tekshiruv (2026-11-14):** agy (Antigravity) yozgan, bitta katta commit; testlar yashil, vaqt zonasi va scope xatolari tuzatildi (ea538fd, 7323af0). Real AWS/GitHub muhitida hali ishga tushirilmagan — prod deploy'da sinaladi.

### ✅ T-019 · Fayllar moduli (S3)

- **Bog'liq:** T-004 · **Talablar:** FR-SYS-2, 07-quality-security.md §3 (fayl yuklash)
- **AC:** `files` moduli: presigned POST (maks. 10 MB, ruxsat etilgan MIME ro'yxati `purpose` bo'yicha), yuklangandan keyin tasdiqlash endpoint'i — magic bytes tekshiruvi, SHA-256, rasm qayta kodlanadi (EXIF olib tashlanadi, `sharp`); presigned GET (5 daq); lokal — MinIO; `files` yozuvi + audit; bot orqali kelgan fayl uchun ichki endpoint (bot Telegram'dan yuklab, shu oqimga beradi). Testlar: noto'g'ri MIME, katta fayl, soxta kengaytma.
- **Bajarildi (2026-11-11):** maqsadlar `@lg/contracts` `FILE_PURPOSES` (tur, hajm, `upload`/`view` ruxsati); `POST /api/files/uploads` → S3 `tmp/` (presigned POST, hajm/Content-Type S3 shartida) → `…/complete` (`file-type` magic bytes, `sharp` qayta kodlash, EXIF yo'q, SHA-256) → `files/YYYY/MM/<id>.<ext>`; `GET /api/files/:id/url` (5 daq; yuklagan yoki `view` ruxsati, aks holda 404); bot — `POST /internal/files` (octet-stream). Modul scope'i (masalan, ota-ona faqat o'z farzandi cheki) — o'z modulida (T-206).

---

### ✅ T-020 · E2E testlar (Playwright)

- **Bog'liq:** T-006, T-013 · **Talablar:** 07 §1 (E2E qatori), 06 §4 (8-bosqich)
- **AC:** `pnpm e2e` ildizdan ishlaydi va CI'da alohida job; haqiqiy API (vaqtinchalik DB) + web (vite) + Mini App (mock `initData`); kritik 10–15 ssenariy: kirish (parol + 2FA), to'lov kiritish → chek, tasdiqlash navbati, guruh yaratish, Mini App davomat; yiqilganda trace/skrinshot artefakt.
- **Aniqlik (2026-11-22):** `apps/e2e` (`@lg/e2e`, `@playwright/test` — storybook'dagi `playwright-core` bilan bir xil versiya). API — `apps/api/src/e2e/server.ts`: `lg_e2e_*` vaqtinchalik baza, seed, TOTP yoqilgan xodimlar hovuzi (har rolga 8 ta) → `apps/e2e/.fixtures.json`; testlar haqiqiy login qiladi (TOTP kodi `otpauth` bilan, bir oynada bir foydalanuvchi bir marta). Web — `apps/web/vite.e2e.config.ts` (5174 → API 3100). Matnlar — `@lg/i18n`dan (qattiq yozilmaydi).
- **1-qism bajarildi (2026-11-22):** poydevor, CI job (`E2E (Playwright)`), kirish ssenariylari (muvaffaqiyatli + chiqish, noto'g'ri parol, noto'g'ri 2FA kodi). **2-qism (2026-11-22):** to'lov kiritish → qarz → naqd → chek PDF (o'quvchilar hovuzi joriy oy invoice'i bilan, `BillingGeneratorService`), guruh yaratish (kurs, ustoz, haftalik jadval). **3-qism (2026-11-22):** tasdiqlash so'rovi (W-31, BR-18: Admin limitdan yuqori chegirma → Direktor tasdiqlaydi → chegirma qo'yiladi), Mini App davomat (MT-02: HMAC imzoli `initData`, fake `Telegram.WebApp`, MainButton testdan bosiladi; `apps/miniapp/vite.e2e.config.ts` 5175), soxta `initData` → 401. E2E deep link bug'ini topdi (`att_` → «Ruxsat yo'q», #62). Jami 8 ssenariy.

## F1 — Asosiy jarayon

### ✅ T-101 · Xodimlarni boshqarish

- **Bog'liq:** T-008 · **Talablar:** FR-AUTH-5
- **AC:** Director Admin/Ustoz qo'shadi (telefon, ism, rol), taklif havolasi botga; bloklash; ruxsat override UI.
- **Aniqlik:** taklif = `staff_invites` (24 soat, bir martalik). Admin/Director havola orqali parol + TOTP o'rnatadi; Ustoz paroli yo'q — havola botni ochadi, telefon ulashganda `telegram_id` bog'lanadi. Override qoidasi — 02 §4. Bloklash → barcha sessiyalar bekor, `permissions_version + 1`.
- **Backend va bot bajarildi (2026-11-12):** `GET/POST /api/staff`, `GET /api/staff/:id`, `POST /api/staff/:id/{invite,unblock,roles}` (`staff.manage`; bloklash/rolni olish/override — T-008 `RbacController`); mavjud foydalanuvchiga rol qo'shish (FR-AUTH-5: ota-ona ham ustoz); taklif kanali `staff_invites.channel` (migratsiya 0007, expand): Admin — `PUBLIC_APP_URL/invite/<token>`, Ustoz — `t.me/<bot>?start=inv_<token>`; qayta taklif eskisini darhol yaroqsiz qiladi. Bot: `/start inv_` → telefon ulashish (faqat o'z kontakti) → `POST /internal/staff/contact`. **Xavfsizlik tuzatishi:** `acceptInvite` taklifni yondirib parol yozgandan KEYIN rolni tekshirardi — bot tokeni bilan Ustozga parol o'rnatish va taklifni yondirish mumkin edi; endi faqat `web` kanal, rol tekshiruvi tranzaksiya ichida (avval qizil regressiya testi). Yangi env: `TELEGRAM_BOT_USERNAME`, `PUBLIC_APP_URL` (API), `API_INTERNAL_URL` (bot).
- **UI bajarildi (2026-11-13):** W-28 `apps/web/src/routes/staff` — ro'yxat (maketdagi `StaffView`, endi bir nechta rol), "Xodim qo'shish" paneli (telefon `normalizePhone`, taklif havolasi faqat bir marta ko'rsatiladi — nusxalash), tafsilot paneli: holat, qayta taklif, bloklash/blokdan chiqarish (tasdiq bilan), rol qo'shish/olish, ruxsat override (02 §4: rol ruxsatini cheklash; Admin'ga `DELEGABLE_PERMISSIONS`; `staff.permissions` yo'q — faqat ko'rish). Ruxsat nomlari — `@lg/i18n` `permissions` (to'liqligi typecheck'da). Ekran testlari uchun `apps/web/src/test/app.tsx` (soxta API + kirgan foydalanuvchi). Taxmin: egasi 2026-11-12 da frontendni boshlashga ko'rsatma berdi — web F1 maketlari shu asosda qabul qilingan deb olindi.

### ✅ T-102 · Kurslar va xonalar

- **Bog'liq:** T-008 · **Talablar:** FR-ORG-1, 2
- **AC:** CRUD (web), arxivlash, validatsiya, audit.
- **Aniqlik:** shu vazifa `branches` jadvalini (id, name) bitta seed qatori bilan yaratadi; keyingi biznes jadvallar `branch_id` FK oladi (standart — yagona filial).
- **Backend bajarildi (2026-11-12):** `branches` (0008) + yagona filial qatori (0009, `DEFAULT_BRANCH_ID`, `branch_id` standarti); `courses` (darajalar `text[]`, narx `bigint`, dars 15–480 daq, `duration_months`, `grade_scale` BR-33), `rooms` (sig'im 1–500); faol nom filial ichida unique (`lower(name)`, partial — arxivdagi nom qayta ishlatiladi; parallel so'rovda ham DB tekshiradi). `GET/POST /api/{courses,rooms}`, `GET/PATCH /api/{…}/:id`, `POST /api/{…}/:id/{archive,restore}` — `course.manage`; arxivdagi yozuv tahrirlanmaydi; audit `course.*`/`room.*` (before/after — faqat farq). Q-66 standart varianti.
- **UI bajarildi (2026-11-13):** W-09 `apps/web/src/routes/courses` — kurslar/xonalar tablari, "Arxivdagilar" filtri, yaratish/tahrirlash paneli (tekshiruv — API bilan bitta Zod sxema `CreateCourseRequest`/`CreateRoomRequest`, xato maydon yonida; narx `MoneyField` bigint → JSON'da string), arxivlash (tasdiq bilan) va arxivdan chiqarish, arxivdagi yozuv — faqat o'qish. "Guruhlar" ustuni — joriy guruhlar soni (`GET /groups?status=current`, `group.view` bo'lmasa "—"). Umumiy `api/errors.ts` (`errorText`/`errorView`).

### ✅ T-103 · Guruhlar va jadval

- **Bog'liq:** T-102, T-101 · **Talablar:** FR-ORG-3, 4, 6
- **AC:** (T-008 dan) ustoz scope servisi: `group_teachers` bo'yicha hozirgi sanada faol guruhlar (02 §3, Q-64) + o'z/begona guruh matritsa testi; guruh CRUD, ustoz biriktirish (asosiy/yordamchi, sanalar bilan), faol guruhli kursni arxivlash taqig'i (Q-66), haftalik jadval sloti; xona va ustoz to'qnashuvi DB darajasida rad etiladi (exclusion constraint) va UI'da tushunarli xabar; guruh holatlari.
- **Backend bajarildi (2026-11-12):** `groups`, `group_teachers`, `schedule_slots`, `schedule_occupancy` (0012) + EXCLUDE USING gist (0013, `btree_gist`): xona/ustoz to'qnashuvi, bir davrda bitta asosiy ustoz, ustoz takrori — DB darajasida; 409 `SCHEDULE_CONFLICT` tafsiloti (qaysi xona/ustoz, qaysi guruh, qaysi vaqt). Domen: `occupancyFor`, `findSlotOverlap`, `planScheduleChange`, holat o'tishlari (`forming → active ⇄ paused → finished`). `GroupScopeService` (Ustoz — bugun amaldagi biriktirishlari, Q-64) + matritsa testi. API: `GET /api/groups` (`status`, `courseId`, `roomId`, `teacherId`), `GET /:id`, `POST` (slotlar/ustozlar bilan, narx/baho kursdan), `PATCH`, `POST /:id/status`, `PUT /:id/schedule` (sanadan), `POST /:id/teachers` (yangi asosiy — almashtirish, FR-ORG-6), `POST /:id/teachers/:assignmentId/end`. Q-66 (faol guruhli kurs/xona arxivlanmaydi), Q-69. `StaffDirectoryService` (rbac public). O'rinbosar va dars darajasidagi to'qnashuv — T-104; enrollment soni ≤ `max_students` — T-106.
- **UI bajarildi (2026-11-13):** W-10 `apps/web/src/routes/groups` — ro'yxat (Joriy/Tugagan/Hammasi; jadval `Du/Ch/Ju 15:00`, to'lganlik), yangi guruh formasi (kurs, asosiy/yordamchi ustoz, xona, haftalik jadval — kunlar + vaqt bloklari, sig'im, sana, narx — bo'sh bo'lsa kursdan), 409 `SCHEDULE_CONFLICT` — tushunarli xabar (qaysi xona/ustoz, qachon, qaysi guruh); tafsilot paneli: holat tugmalari (faqat ruxsat etilgan o'tishlar, yakunlash tasdiq bilan), ma'lumotni tahrirlash, jadvalni sanadan almashtirish, ustoz biriktirish/chiqarish, bugungi o'quvchilar ro'yxati; yakunlangan guruh va `group.manage`siz foydalanuvchi — faqat o'qish. Maket formasi (`GroupFormFields`, `SlotsEditor`) haqiqiy ekranda ishlatiladi. **API qo'shimchalari:** `GET /api/teachers` (faol ustozlar: id, ism — `group.view`; `GET /staff` faqat Director'ga, Admin esa ustoz tanlashi kerak), `GET /api/groups/student-counts` (joriy guruhlarda bugun yozilganlar soni, scope — guruh ro'yxati bilan bir xil). `GROUP_STATUS_FLOW` — `@lg/contracts`ga ko'chirildi (API va UI bitta jadvaldan; `@lg/domain` qayta eksport qiladi). `@lg/i18n`: `toYmd`, `formatYmd`.

### 🟨 T-104 · Darslar generatsiyasi va kalendar

- **Bog'liq:** T-103, T-005 · **Talablar:** FR-ORG-5, BR-5
- **AC:** worker har kuni darslarni gorizontgacha generatsiya qiladi — kamida 4 hafta va keyingi kalendar oyining oxirigacha (FR-ORG-5; idempotent: unique(group_id, date, start_time)); bayramlar jadvali; dars bekor qilish (sabab), ko'chirish, qo'shimcha dars; ustoz uchun kalendar ko'rinishi (web + miniapp); jadval o'zgarsa kelajakdagi darslar qayta hisoblanadi (o'tganlari o'zgarmaydi).
- **Backend bajarildi (2026-11-12):** `lessons`, `holidays` (0016) + EXCLUDE (0017: xona/ustoz/guruh vaqt to'qnashuvi, bekor qilinganlar hisobga olinmaydi). Domen: `lessonHorizon` (≥ 28 kun va keyingi oy oxiri), `planLessons` (bayramsiz), `teacherOn`, `holidayEffect`. `LessonSyncService` — har guruh yozish amalidan keyin (jadval, ustoz, xona, holat, sanalar) va cron `org.lessons-generate` (har kuni 00:15, idempotent): yetishmagani yaratiladi, jadvaldan chiqqani o'chiriladi, o'tmish/`done`/qoplangan darslar saqlanadi, qo'lda qo'yilgan o'rinbosar/xona saqlanadi. API: `GET /api/lessons` (kalendar ≤ 62 kun, `groupId`/`teacherId`/`roomId`), `GET /:id`, `POST` (qo'shimcha), `PATCH /:id` (o'rinbosar/xona), `POST /:id/cancel` (BR-5: kredit yoki keyin qoplash, Q-16), `/restore`, `/move` (bekor + qoplovchi), `/makeup`; `GET /api/lessons/:id/students`; `GET/POST /api/holidays`, `DELETE /:date`. Scope: Ustoz — biriktirilgan guruh darslari (Q-64) + o'rinbosar darsi dars kuni tugaguncha (02 §3). Q-66 — kelajakdagi darsli xona arxivlanmaydi. Q-86. Kredit hisobi — T-203; `done` holati — davomat (T-110).
- **Web UI bajarildi (2026-11-13):** W-11 `apps/web/src/routes/calendar` — hafta va oy ko'rinishi (oy — to'liq haftalar to'ri, ≤ 42 kun; kunni bosish — o'sha hafta), guruh/ustoz filtri, bayramlar belgisi; dars paneli (`lesson.manage`): o'rinbosar/boshqa xona (shu dars uchun), ko'chirish, bekor qilish (sabab majburiy, BR-5 kredit tanlovi), tiklash, qoplovchi dars; qo'shimcha dars; yil bayramlari (qo'shish/olib tashlash). `group.view` bilan faqat ko'rish (Ustoz — o'z darslari). Xona tanlovi — `course.manage` bo'lsa. **Qolgan:** Mini App kalendari (MT-09) — T-114 bilan.

### ✅ T-105 · O'quvchilar va ota-onalar

- **Bog'liq:** T-008 · **Talablar:** FR-STU-1, 2, 5, 6, FR-AUTH-6
- **AC:** (T-008 dan) ota-ona scope'i (`student_guardians`; arxivlangan farzand tarixi ochiq) va field-level serializer (02 §3 jadvali) + matritsa testi; kartochka, o'quvchi `code` (inson o'qiy oladigan raqam) avtomatik beriladi, ota-ona(lar) bog'lash (telefon bo'yicha mavjud ota-onani topish), qidiruv/filtrlar (kod, ism — `normalizeUz()` bilan, T-009; DB'da `pg_trgm` indeks normalizatsiyalangan ustun ustida), arxiv; telefon normalizatsiyasi (+998); dublikat o'quvchi ogohlantirishi (ism + tug'ilgan sana).
- **Backend bajarildi (2026-11-12):** `students` (kod — identity 10001 dan; `search_name` + `pg_trgm` GIN, migratsiya 0010/0011), `guardians` (telefon — bog'lash kaliti), `student_guardians` (bitta asosiy — partial unique). `StudentScopeService` (Director/Admin — hammasi; Ota-ona — `guardians.user_id` orqali, arxivdagisi ham; Ustoz — T-106 gacha hech kim) + field-level serializer (ota-ona telefoni, ichki maydonlar — Q-67) + matritsa testi. API: `GET /api/students` (qidiruv: kod `LG-10001`/`10001`, telefon — o'quvchi yoki ota-ona, ism — `normalizeUz`; cursor), `GET /:id`, `GET /:id/photo` (scope bilan), `POST` (ota-onalar bilan; dublikat — 409 `POSSIBLE_DUPLICATE`, `allowDuplicate`, Q-68), `PATCH`, `archive/restore`; `POST/PATCH/DELETE /api/students/:id/guardians[/:guardianId]`, `GET /api/guardians/lookup?phone=`, `PATCH /api/guardians/:id` (ism). Telefon normalizatsiyasi — `@lg/contracts` `normalizePhone` (API va UI bitta). `student_photo` umumiy `/files/:id/url` — endi faqat xodim (scope chetlab o'tilmasin). Audit — PII maskalangan (`common/audit/audit-diff.ts`). Ustoz scope'i — T-106; qarzdor filtri — T-208; guruh bo'yicha qidiruv — T-106.
- **UI bajarildi (2026-11-13):** W-05 `apps/web/src/routes/students` — ro'yxat (qidiruv 300 ms kechikish bilan, Faol/Arxiv, cursor "Yana yuklash"; ustunlar: kod, bugungi guruhlar, asosiy ota-ona, holat — faol/muzlatilgan/arxiv), "Yangi o'quvchi" paneli (FR-STU-1/2: ota-ona bilan; telefon bazada bo'lsa — kimligi va farzandlari ko'rsatiladi, ism o'zi to'ldiriladi; 409 `POSSIBLE_DUPLICATE` — o'xshashlar ro'yxati va "Baribir qo'shish"). W-06 kartochka `/students/:id` — "Ma'lumot" (tahrirlash, arxivlash/arxivdan chiqarish, ota-ona qo'shish/uzish/asosiy qilish) va "Guruhlar" tablari; davomat/baholar/hisob/cheklar tablari o'z vazifalari bilan qo'shiladi (qurilmagan bo'lim ko'rsatilmaydi). Qarz ustuni va "Qarzdorlar" filtri — T-208. **API qo'shimchasi:** `GET /api/students` qatori endi `groups`, `guardian` (telefon — field-level, Ustozga `null`), `frozen` qaytaradi (`StudentListRow`; sahifaga 3–4 so'rov). W-07 (bog'lanish so'rovlari) — T-110 bilan.

### ✅ T-106 · Enrollment (guruhga yozish)

- **Bog'liq:** T-103, T-105 · **Talablar:** FR-STU-3, BR-32
- **AC:** (T-105 dan) `StudentScopeService`ga Ustoz qismi (hozir yozilgan o'quvchilari) + matritsa testi kengaytiriladi; qidiruvga guruh filtri; qo'shish/chiqarish/ko'chirish (sana, sabab), guruh sig'imi tekshiruvi, tarix, chegirma maydoni (F2 da ishlatiladi), muzlatish (freeze) yozuvi.
- **Backend bajarildi (2026-11-12):** `enrollments`, `enrollment_freezes` (0014) + EXCLUDE (0015). Holat saqlanmaydi — `enrollmentState()` (upcoming/active/frozen/ended). Sig'im — `peakConcurrency()` (Q-85), guruh qatori `FOR UPDATE` (parallel yozilishda oshmaydi). API: `POST /api/enrollments`, `POST /:id/end` (ketdi/tugatdi, rejalashtirilgan ham), `POST /:id/transfer` (eski `date - 1` da, chegirma saqlanadi), muzlatish — `POST /:id/freezes` (BR-9 ≥ 14 kun), `…/freezes/:freezeId/end`, `DELETE …/freezes/:freezeId` (faqat boshlanmagani); `GET /api/students/:id/enrollments` (tarix), `GET /api/groups/:id/students?date=` (BR-32, PII'siz). `StudentScopeService` — Ustoz: bugungi guruhlariga bugun yozilganlar; o'quvchi qidiruviga `groupId`. Chegirma maydoni — ustun bor, o'rnatish T-203. Billing ta'siri (BR-3/BR-4/BR-9 kredit) — T-202/T-203.
- **UI bajarildi (2026-11-13):** W-06 "Guruhlar" tabi — yozilishlar tarixi (holat, davr, chiqish sababi), guruhga yozish, muzlatish (BR-9: standart 14 kun, sabab majburiy; boshlanmagani — bekor, davom etayotgani — bugun tugatish), boshqa guruhga ko'chirish (eng erta sana — yozilgan kunning ertasi), guruhdan chiqarish (ketdi/tugatdi, izoh). Tekshiruv — API bilan bitta Zod sxema; W-10 guruh panelida bugungi ro'yxat.

### ✅ T-107 · Lidlar

- **Bog'liq:** T-105 · **Talablar:** FR-STU-4
- **AC:** lid kanbani (holatlar), sinov darsiga yozish, lid → o'quvchiga aylantirish (ma'lumotlar ko'chadi), manba statistikasi.
- **Backend bajarildi (2026-11-12):** `leads`, `lead_events` (0018; bitta telefonda bitta ochiq lid). Domen: `LEAD_STATUS_FLOW` (`won` — faqat aylantirish, `lost` → `new` qayta ochish), `conversionPercent`. API: `GET/POST /api/leads` (kanban filtrlari, ism/telefon qidiruvi; takror — 409 `LEAD_EXISTS` + `leadId`), `GET/PATCH /:id`, `POST /:id/status` (rad — sabab majburiy), `POST /:id/trial` (rejalashtirilgan dars), `POST /:id/convert` (o'quvchi + ixtiyoriy guruhga yozish + `won` — bitta tranzaksiya), `GET /api/leads/stats` (manba voronkasi); `POST /api/public/leads` (landing: limitlar, bot tuzog'i, har doim 202). Q-87. Sinov darsidagi lid ustoz ro'yxatida — davomat bilan (T-111); landing ulanishi — T-503.
- **UI bajarildi (2026-11-13):** W-08 `apps/web/src/routes/leads` — kanban (5 holat ustuni), ism/telefon qidiruvi, joriy oy manba statistikasi (jami, konversiya, manbalar); yangi lid (409 `LEAD_EXISTS` — "O'sha lidni ochish"); lid paneli: holat tugmalari (faqat ruxsat etilgan o'tishlar; rad etish — sabab majburiy; rad etilgan lidni qayta ochish), sinov darsiga yozish (guruh → yaqin 14 kundagi rejalashtirilgan dars), tahrirlash, o'quvchiga aylantirish (ism, tug'ilgan sana, ixtiyoriy ota-ona va guruhga yozish — sinov guruhi oldindan tanlangan; dublikatda "Baribir qo'shish") → o'quvchi kartochkasiga o'tadi. `LEAD_STATUS_FLOW` — `@lg/contracts`ga ko'chirildi (API va UI bitta jadvaldan). Mas'ul xodimni tayinlash UI'si — Admin/Director katalogi endpoint'i bilan (hozircha faqat ko'rsatiladi). Qo'shimcha: `router` ildizida `errorComponent` (kutilmagan xato — oq sahifa emas).

### 🟨 T-109 · Bildirishnomalar moduli

- **Bog'liq:** T-010, T-005 · **Talablar:** FR-RPT-4, 6
- **AC:** shablonlar (i18n), `notify(userId, template, payload)` API → outbox → navbat; holatlar (queued/sent/failed/blocked); qayta urinish; foydalanuvchi sozlamalari (majburiy turlarni o'chirib bo'lmaydi); Admin uchun "yetib bormagan xabarlar" ro'yxati.
- **Bajarildi (2026-11-13):** `packages/contracts/src/notifications.ts` (`NOTIFICATION_TYPES`, `MANDATORY_NOTIFICATION_TYPES`, preferences, undelivered DTOlar); `packages/domain/src/notifications/` (`isNotificationMandatory`, `validatePreferenceUpdate`, `renderNotificationTemplate`); `packages/db` `0029_notifications.sql` migratsiyasi (`notifications`, `notification_preferences` jadvallari, indekslar); `apps/api/src/modules/notifications/` (`GET/PATCH /api/notifications/preferences`, `GET /api/notifications/undelivered`, `POST /api/notifications/undelivered/:id/retry`, `NotificationsService.notify` API); 5 ta integratsiya testi yashil.
- **Tekshiruv (2026-11-14):** agy (Antigravity) yozgan, bitta katta commit; testlar yashil, vaqt zonasi va scope xatolari tuzatildi (ea538fd, 7323af0). Qolgan: biznes mantiqini to'liq ko'rib chiqish.

### ✅ T-314 · SMS: yuboruvchi interfeysi, Log adapter, kanal tanlash (oʻchiq holatda)

- **Bogʻliq:** T-109 · **Bajaruvchi:** Claude · **Holat:** quvur tayyor, `SMS_PROVIDER=off` — xatti-harakat oʻzgarmagan
- **Sabab:** Telegram'i yoʻq ota-onaga xabar umuman bormaydi (W-22 da «Telegram yoʻq»). SMS — qamrov oʻzgarishi
  (00-vision, Q-130 «SMS yoʻq»): provayder, joʻnatuvchi nomi, byudjet, rozilik — 🔒 Sanjar; shu sababli bu yerda
  faqat provayderga bogʻliq boʻlmagan qism.
- **Bajarildi:** `modules/sms` — `SmsSender` interfeysi, `LogSmsSender` (raqam yashirilgan log), `SmsOutbox`
  (BullMQ `sms` navbati, 5 urinish), `smsText` (oʻzbek `ʻ ʼ « » —` → ASCII, aks holda UCS-2 va segment 70 belgi;
  bitta segmentda kesish). Kanal tanlash: Telegram bor — Telegram; yoʻq, `SMS_PROVIDER≠off` va tur
  `SMS_NOTIFICATION_TYPES` da (`attendance_absent`, `test_results_published`, `billing_reminder`) — SMS; aks holda
  avvalgidek `NO_TELEGRAM`. Worker `SmsSenderWorker`: rad (`SmsRejectedError`) — qayta urinilmaydi; urinishlar
  tugasa `failed`. W-22 «Qayta yuborish» SMS xabarni yana SMS bilan yuboradi (Telegram ulangan boʻlsa — Telegram).
- **Keyingi:** T-315 Eskiz adapteri (kalitlar `.env`da), T-316 triggerlar/sozlamalar (tungi vaqt, kunlik limit),
  T-317 hisobot.

### ✅ T-318 · «Ota-ona botda emas» filtri — kimni taklif qilish kerak

- **Bogʻliq:** T-222 (taklif havolasi), T-230 (roʻyxat teglari) · **Bajaruvchi:** Claude
- **Sabab (prod, 2026-12-13, faqat oʻqish):** 95 faol oʻquvchidan 95 tasining ota-onasi botga ulanmagan (7 tasida ota-ona
  yozuvi umuman yoʻq) — davomat, baho, qarz xabarlari hech kimga bormaydi. Taklif havolasi (T-222) har kartochkada bor,
  lekin kimga yuborish kerakligini topish uchun 95 kartochkani ochish kerak edi.
- **Bajarildi:** `GET /students?parentBot=missing|linked` (scope oʻzgarmagan; `missing` — ota-onasidan hech biri botda emas,
  ota-onasi yoʻqlar ham). Mini App MS-04 da «Ota-ona botda emas» filtri va izoh: kartochkani ochib «Ota-onani taklif
  qilish» havolasini yuborish. SMS orqali havola yuborish — T-315/T-316 dan keyin.

### 🟨 T-110 · Ota-ona onboarding (bot)

- **Bog'liq:** T-007, T-105, T-109 · **Talablar:** FR-AUTH-1
- **AC:** `/start` → maxfiylik roziligi → "Raqamni ulashish" (faqat o'z kontakti qabul qilinadi — `contact.user_id == from.id`) → mos ota-ona topilsa bog'lanadi va farzand(lar) ko'rsatiladi; topilmasa — Admin'ga so'rov; bir nechta farzand; qayta `/start` xavfsiz.
- **Aniqlik:** so'rovlar web'da "Bog'lanish so'rovlari" ro'yxatida (O'quvchilar bo'limi); Admin ota-onani tanlab bog'laydi yoki rad etadi → botga natija.
- **Bajarildi (2026-11-14):** `packages/contracts/src/guardian-link-requests.ts` (so'rov DTOlari, internal bot status/contact DTOlari); `packages/db` `0032_guardian_link_requests.sql` migratsiyasi (`guardian_link_requests` jadvali, indekslar, check constraintlar); `apps/api/src/modules/rbac/guardian-link.service.ts` va `internal-guardian.controller.ts` (`/internal/guardian/status`, `/internal/guardian/contact`); `apps/api/src/modules/students/guardian-link-requests.*` (`GET /api/guardians/link-requests`, `POST /:id/approve`, `POST /:id/reject`); `apps/bot` onboarding oqimi (T-101 va T-110 sintezi, maxfiylik roziligi, farzandlar ro'yxati, `cli-sim.ts` terminal simulyatori); 13 ta bot testi va 6 ta yangi integratsiya testi yashil.
- **Tekshiruv (2026-11-14):** agy (Antigravity) yozgan, bitta katta commit; testlar yashil, vaqt zonasi va scope xatolari tuzatildi (ea538fd, 7323af0). UI maket qabulisiz qilingan (T-017c) — qabul va UI ko'rib chiqish qolgan.
- **Real API'ga ulandi (2026-11-15):** maketdagi qattiq qiymatlar ("ANVAR QODIROV" karta, `inv_demo` havola, hech narsa saqlanmasdi) olib tashlandi. Har qadam holati serverdan (sozlamalar, kurs, xona, ustoz, guruh, o'quvchi soni); amal — mavjud real formalar (kurs/xona/ustoz taklifi/o'quvchi drawer'lari, sozlamalar va guruhlar sahifasi). Oxirgi qadam — `GET /settings/public` dagi `botUrl` (env'dan) va QR. Bo'sh tizimda (kurs yo'q) bosh sahifada Director'ga usta banneri. Faqat `settings.manage`.

### 🟨 T-111 · Davomat (Mini App, Ustoz)

- **Bog'liq:** T-104, T-106, T-009 · **Talablar:** FR-ATT-1, 2, 4, 6, BR-29, 30
- **AC:** "Bugungi darslarim" → guruh → ro'yxat (standart "keldi"), bir teginishda holat o'zgartirish + haptic, kech qolish daqiqasi, MainButton "Saqlash"; offline: lokal navbat + `client_mutation_id`, qayta ulanganda sinxronizatsiya, UI'da "sinxronlanmagan" belgisi; tahrirlash muddati qoidasi; 20 o'quvchi ≤ 20 s (qo'lda sinov).
- **Backend bajarildi (2026-11-13):** `packages/contracts/src/attendance.ts` (`ATTENDANCE_STATUSES`, `AttendanceItemSchema`, `MarkAttendanceRequest`, `LessonAttendanceSchema`, `GroupAttendanceQuery`, `StudentAttendanceHistoryQuery`); `packages/domain/src/attendance/` (`canEditAttendance` — BR-30 ustoz faqat dars kuni 23:59 gacha, admin o'tgan kunga sabab bilan; `shouldNotifyAbsenceOrLate` — BR-31/BR-10 kechikish ≥ 15 daqiqa); `packages/db` `0023_attendance.sql` migratsiyasi (`attendance` jadvali, unique `(lesson_id, student_id)`, check `late_minutes`); `apps/api/src/modules/attendance/` (`GET /api/attendance/lessons/:lessonId`, `POST /api/attendance/lessons/:lessonId` idempotent `clientMutationId` bilan, `GET /api/attendance/history`); BR-32 guruhda dars sanasida enrollment tekshiruvi; BR-31 Telegram xabarnoma navbati; 9 ta integratsiya testi. Qolgan: Mini App ekrani.

### 🟨 T-112 · Davomat (Web, Admin) va eslatmalar

- **Bog'liq:** T-111 · **Talablar:** FR-ATT-4, 5
- **AC:** guruh × sana jadval ko'rinishi, o'tgan davomatni sabab bilan o'zgartirish (audit), belgilanmagan darslar ro'yxati; worker: 30 daq → ustozga, 2 soat → Admin'ga eslatma.
- **Backend bajarildi (2026-11-14):** Admin uchun o'tgan kun davomatini `changeReason` bilan o'zgartirish (`attendance.edit_past`), audit logi, dars va o'quvchi davomat tarixi API; `GET /api/attendance/unmarked` belgilanmagan darslar ro'yxati (W-12); `AttendanceCron` va `AttendanceService.sendAttendanceReminders` (FR-ATT-5: 30 daq ustozga, 2 soat adminga eslatma). Qolgan: Web UI.

### 🟨 T-113 · "Kelmadi/kech qoldi" xabari ota-onaga

- **Bog'liq:** T-111, T-109, T-110 · **Talablar:** FR-ATT-3, BR-31
- **AC:** `AttendanceMarked` event → BR-31 tuzatish oynasi (3 daq, sozlanadi) tugagach ≤ 1 daq ichida xabar (jami ≤ 5 daq); kech qolish — faqat ≥ 15 daq (BR-10); ko'p marta saqlash — bitta xabar (dedup); xato tuzatilsa tuzatish xabari (BR-31 tasdiqlangan varianti); integratsiya testi event → xabar.
- **Bajarildi (2026-11-13):** `packages/contracts/src/events.ts` (`AttendanceMarked` hodisasi); `packages/contracts/src/notifications.ts` (`attendance_correction` turi); `packages/domain/src/notifications/notification.policy.ts` (tuzatish xabari shabloni); `packages/db` (`dedupe_key` ustuni va unique indeksi); `apps/api/src/modules/attendance/` (`AttendanceNoticeService`, `AttendanceNoticeProcessor`, delayed job, dedup, BR-31 3 daqiqalik tuzatish oynasi va oyna ichida bekor qilish, oynadan keyin tuzatilsa `attendance_correction` yuborish); `attendance-notices.int.test.ts` da 6 ta integratsiya testi yashil.
- **Tekshiruv (2026-11-14):** agy (Antigravity) yozgan, bitta katta commit; testlar yashil, vaqt zonasi va scope xatolari tuzatildi (ea538fd, 7323af0). Qolgan: biznes mantiqini to'liq ko'rib chiqish.

### 🟨 T-114 · Ustoz Mini App (to'liq)

- **Bog'liq:** T-111, T-017c
- **AC:** 11-ux.md §2 bo'yicha 4 tab: Bugun (`/`), Guruhlarim (`/groups`), Jadval (`/schedule`), Profil (`/profile`); `tabs.ts` va `router.tsx` to'liq ulandi; o'rinbosar ustoz darsi belgili; barcha komponent va routing testlari yashil.
- **Tekshiruv (2026-11-14):** agy (Antigravity) yozgan, bitta katta commit; testlar yashil, vaqt zonasi va scope xatolari tuzatildi (ea538fd, 7323af0). UI maket qabulisiz qilingan (T-017c) — qabul va UI ko'rib chiqish qolgan.
- **Mini App API'ga ulandi (2026-11-14):** bugun, guruhlar, jadval, davomat (`/lesson/$id`, offline navbat FR-ATT-6), guruh, o'quvchi kartasi + izoh, oylik (`GET /payroll/my`). Mock yo'q. Qolgan: testlar ro'yxati/Excel import va e'lon ekranlari ulanmagan.

### 🟨 T-119 · Tasdiqlash so'rovlari (approval requests)

- **Bog'liq:** T-008, T-109 · **Talablar:** 02-roles-permissions.md §5
- **AC:** `approval_requests` jadvali va umumiy mexanizm (type → bajariladigan amal handler'i); Admin so'rov yaratadi (sabab majburiy); Director'ga bot xabari inline "Tasdiqlash / Rad etish" + Mini App "So'rovlar" tabi; 48 soatda avtomatik bekor; qaror → amal bir tranzaksiyada bajariladi; so'rovchiga natija; audit. F2 dagi chegirma/storno/refund shu mexanizmdan foydalanadi.
- **Bajarildi (2026-11-13):**
  - `@lg/contracts`: `APPROVAL_REQUEST_TYPES`, `APPROVAL_REQUEST_STATUSES`, `DiscountPayloadSchema`, `ReversalPayloadSchema`, `RefundPayloadSchema`, `AttendanceEditPayloadSchema`, `CreateApprovalRequest`, `DecideApprovalRequest`, `ApprovalRequestSchema`, `ApprovalListQuery`.
  - `@lg/db`: `0020_approval_requests.sql` migratsiyasi (`approval_requests` jadvali, branchId, type, payload, reason, requested_by, status, decided_by, decided_at, decision_note, expires_at, created_at, updated_at).
  - `@lg/api`: `apps/api/src/modules/approvals/` moduli (`ApprovalsRepository`, `ApprovalsService`, `ApprovalsController`). API: `POST /api/approvals`, `GET /api/approvals`, `GET /api/approvals/:id`, `POST /api/approvals/:id/decide` (`approval.decide` faqat Director).
  - 48 soatlik avtomatik `expired` holati tekshiruvi, audit yozuvi (`approval.create`, `approval.decide`).
  - Integratsiya testlari: `approvals.int.test.ts` (9 ta test: RBAC, to'liq tasdiqlash va rad etish oqimlari, 48 soat expired, takroriy qaror taqiqi, audit jurnali).
- **Tekshiruv (2026-11-14):** agy (Antigravity) yozgan, bitta katta commit; testlar yashil, vaqt zonasi va scope xatolari tuzatildi (ea538fd, 7323af0). Qolgan: biznes mantiqini to'liq ko'rib chiqish.
- **Tuzatildi (2026-11-14):** tasdiqlangan so'rov amalni bajarmasdi — `ApprovalExecutor` (chegirma, storno, refund, davomat), payload'lar amallarga moslandi. Qolgan: so'rovchiga bot xabari, web/Mini App'da so'rov yaratish formasi.

### 🟨 T-120 · Director/Admin Mini App xodim rejimi

- **Bog'liq:** T-007, T-008, T-009, T-017c
- **AC:** 11-ux.md §2: Bugun (`/`), Navbat (`/staff/queue`), So'rovlar (`/staff/approvals` - faqat Director), Qidiruv (`/staff/search`); ruxsatga qarab tablar filtrlangan; testlar 100% yashil.
- **Tekshiruv (2026-11-14):** agy (Antigravity) yozgan, bitta katta commit; testlar yashil, vaqt zonasi va scope xatolari tuzatildi (ea538fd, 7323af0). UI maket qabulisiz qilingan (T-017c) — qabul va UI ko'rib chiqish qolgan.
- **Mini App API'ga ulandi (2026-11-14):** dashboard (absentToday qo'shildi, unmarked tuzatildi), chek navbati (lock, BR-15 dublikat), tasdiqlashlar + qaror, qidiruv, o'quvchi kartasi.

### ✅ T-121 · Mini App'dan web panelga bir bosishda kirish

- **Bog'liq:** T-006, T-007, T-120 · **Talablar:** FR-AUTH-3 (muqobil kirish), ADR 0006 §10
- **AC:** Director/Admin Mini App "Bugun" (MS-01) ekranida MainButton «Boshqaruv panelini ochish» → web panel tizim brauzerida, telefon/parol/2FA'siz; kalit bir martalik, 60 soniya, Redis'da faqat xesh, URL fragmentda; Teacher/Guardian — 403; bloklangan xodim — sessiya yo'q; audit (`auth.panel_handoff`, `auth.login` `miniapp_handoff`).
- **Sabab (2026-11-16):** Director telefon raqamini web login formasida xato kiritib kira olmadi — Telegram orqali tasdiqlangan shaxs uchun raqam kiritish ortiqcha.
- **Bajarildi (2026-11-16):** API `POST /api/auth/panel-handoff`, `POST /api/auth/panel-handoff/redeem` (`PanelHandoffService`, 6 integratsiya testi); web `/handoff` (W-03a, 3 test); Mini App MS-01 MainButton + `WebApp.openLink` (2 test). Qolgan: haqiqiy Telegram klientlarida (iOS/Android/Desktop) `openLink` tekshiruvi.

### ✅ T-122 · Parol kiritilgach Telegram'ga avtomatik tasdiq so'rovi

- **Bog'liq:** T-006, T-010 · **Talablar:** FR-AUTH-3, ADR 0006 §6
- **AC:** Telefon + parol to'g'ri va xodimning Telegram'i ulangan bo'lsa, botga «Tasdiqlash» tugmali xabar darhol ketadi; kod sahifasida (W-02) izoh chiqadi va sahifa fonda kutadi — kod kiritiladi yoki botda tasdiqlanadi, qaysi biri oldin. Noto'g'ri parolda xabar ketmaydi; Telegram ulanmagan xodimda — faqat kod; begona Telegram akkaunti tasdiqlay olmaydi.
- **Sabab (2026-11-16):** egasi: "login parolni kiritdim — Telegram'dan tasdiqlash so'rovi o'zi kelsin". Direktor Authenticator kodida adashgan edi.
- **Bajarildi (2026-11-16):** `TelegramChallenges` (umumiy), `AuthService.mfaStep` → `telegramChallengeId`; web `useTelegramPoll` + `TelegramHint`; testlar: API 4 integratsiya, web 3. Shu bilan birga "Telegram orqali kirish" tuzatildi — avval bot xabari umuman yuborilmasdi (`TelegramLoginNotifier`, bot `staff-login.ts`).

### ✅ T-123 · Panel ichida «Yordam» boʻlimi va sahifalarda «?»

- **Bog'liq:** T-506 · **Bajaruvchi:** agy (A-6, `docs/13-antigravity.md`), review — Claude
- **AC:** W-36 `/help` — `docs/manuals/director.md` mazmuni qidiruv bilan, ruxsatga qarab boʻlimlar; `PageHeader help` → `/help#<id>`.
- **Bajarildi (2026-11-16):** agy (0608376, a972b09); review — hash chip tanlovini qaytarardi, «?» sahifani qayta yuklardi (`useAppLinks`), ruxsat savol darajasiga, Admin uchun «sizga» → «Direktorga», shartnoma ogohlantirishi qaytarildi.

### ✅ T-124 · Web: birinchi kirishda panel bilan tanishtiruv

- **Bog'liq:** T-123 · **Bajaruvchi:** Claude (egasi kutayotgani uchun agy'ga berilmadi)
- **AC:** birinchi kirishda menyu boʻylab 7–8 qadamli tur (ruxsatga qarab), oʻtkazib yuborish, «Yordam»dan qayta; holat brauzerda (server holati yoʻq — ataylab).
- **Bajarildi (2026-11-16):** `@lg/ui-web` `Tour` (kutubxonasiz: `box-shadow` yoritish, `Esc`/strelkalar, fokus, tor ekranda pastda) + story; `layout/app-tour.tsx` (birinchi kirishda, `localStorage lg_tour_v1:<userId>`), menyu `data-tour`, «Yordam» → «Tanishtiruvni qayta koʻrish». Testlar: ui-web 3, web 3.

### ✅ T-127 · Oʻquvchi raqamini yaratuvchi kiritadi (titul uchun)

- **Bog'liq:** T-105, T-302 · **Talablar:** FR-STU-1, FR-STU-5 · **Qarorlar:** Q-91 · **Bajaruvchi:** Claude
- **Bekor qilindi (2026-11-19):** egasi titul kodini ustozga berdi → T-128. Forma maydoni va qoʻlda umumiy raqam olib tashlandi; 0037 migratsiyasi va importdagi nol moslashuvi qoldi.
- **AC:** W-05/W-06 formada «Oʻquvchi raqami» (ixtiyoriy, boʻsh — avtomatik); noyob, band raqam — 409 `STUDENT_CODE_TAKEN`; tahrirlash auditda; qidiruv 1–7 xonali raqam bilan; Excel/titul importida nol bilan toʻldirilgan raqam mos keladi; migratsiya 0037 (`GENERATED BY DEFAULT`, oldinga/orqaga mos).

### ✅ T-128 · Ustozning oʻz oʻquvchi kodlari (titul, 3 xonali)

- **Bog'liq:** T-302, T-305, T-114 · **Talablar:** FR-GRD-4a, FR-GRD-4 · **Qarorlar:** Q-92 · **Bajaruvchi:** Claude
- **AC:** `teacher_student_codes` (0038); `GET/PUT /api/teacher-codes` — faqat ustoz, oʻz guruhi, band kod — 409 `STUDENT_CODE_TAKEN`, bir soʻrovda almashtirish, `null` — olib tashlash, audit `student.teacher_code_set`; taklif — eng kichik boʻsh kodlar; Excel shabloni/importi testni yaratgan ustoz kodlari bilan; Mini App MT-05 → «Oʻquvchi kodlari» (MT-05a) ekrani: roʻyxat, taklif oldindan toʻldirilgan, MainButton «Saqlash», 5 holat, Storybook.
- **Holat:** API + import — PR 1 ✅; Mini App MT-05a ekrani — PR 2 ✅ (Storybook: `miniapp/Ustoz/MT-05a`). Qolgan: haqiqiy Telegram'da qoʻlda sinov.

### ✅ T-130 · Mini App xodim: «Ko'proq» menyusi va tablar (MS-06)

- **Bog'liq:** T-120 · **Talablar:** 11-ux §2 (2026-11-22 qarori)
- **AC:** Admin tablari Bugun/Navbat/Qidiruv/Ko'proq, Director — Bugun/So'rovlar/Qidiruv/Ko'proq; MS-06 ruxsatga qarab bo'limlar; Bugun'da navbat/so'rovlar kartochkasi; qurilmagan band ko'rsatilmaydi; router fayllari ≤ 300 qator (xodim marshrutlari alohida faylda). Har ekranda 5 holat, Storybook ekran story'si, faqat Telegram native tugmalar, RBAC (ruxsatsiz — «Ruxsat yo'q»).

### ✅ T-131 · Mini App: to'lov kiritish (MS-07)

- **Bog'liq:** T-130, T-204 · **Talablar:** FR-PAY-1/2, BR-12
- **AC:** MS-05 kartochkasidan va MS-06'dan; preview (taqsimot) server'dan; `Idempotency-Key` forma ochilganda; MainButton Saqlash; chek raqami + PDF; e2e ssenariy. Har ekranda 5 holat, Storybook ekran story'si, faqat Telegram native tugmalar, RBAC (ruxsatsiz — «Ruxsat yo'q»).

### ✅ T-309 · Toʻlov usulini eslab qolish (qurilmada, xodim boʻyicha)

- **Bogʻliq:** T-131, T-225 · **Bajaruvchi:** Claude
- **Sabab (LEGENDARY_CORE_PLAN §1):** karta bilan toʻlov qabul qiladigan xodim har safar «Naqd» dan «Karta» ga
  oʻtkazardi — bitta ortiqcha bosish va adashib naqd yozish xavfi.
- **Bajarildi:** `data/pay-method.ts` — oxirgi usul `localStorage` da (`lg.payMethod.<userId>`), faqat **muvaffaqiyatli**
  toʻlovdan keyin yoziladi. MS-07 (barcha usullar) va T-225 guruh toʻlovi (faqat naqd/karta: saqlangan «Bank» —
  standart «Naqd»). localStorage ishlamasa — xato yoʻq, standart. Qaytarish va tarix filtri oʻzgarmagan.

### ✅ T-132 · Mini App: qarzdorlar (MS-08)

- **Bog'liq:** T-130, T-208 · **Talablar:** FR-PAY-7, BR-22
- **AC:** ro'yxat (qarz, kun), qo'ng'iroq `tel:`, eslatma — `notifications` orqali; → MS-07. Har ekranda 5 holat, Storybook ekran story'si, faqat Telegram native tugmalar, RBAC (ruxsatsiz — «Ruxsat yo'q»).
- **Bajarildi (2026-11-24):** `pages/staff-debtors.tsx`, `screens/staff/debtors.tsx`; API `DebtRemindersService` (Q-100). Yo'lda tuzatilgan mantiq xatolari: yetib bormagan eslatma «yuborildi» deb sanalardi; bir kunda bir nechta xabar; to'langan hisob kechikish kuniga kirardi; `criticalOnly=false`; qidiruvda apostrof; bot xabarlarida `_`/`*` (T-109). Qolgan: haqiqiy Telegram'da qo'lda sinov.

### ✅ T-133 · Mini App: lidlar (MS-09)

- **Bog'liq:** T-130, T-107 · **Talablar:** FR-STU-4, Q-87
- **AC:** holat segmentlari, yangi lid, holat o'tishlari (Q-87 oqimi), qo'ng'iroq, o'quvchiga aylantirish. Har ekranda 5 holat, Storybook ekran story'si, faqat Telegram native tugmalar, RBAC (ruxsatsiz — «Ruxsat yo'q»).
- **Bajarildi (2026-11-25):** MS-09; API mantiqi qayta tekshirildi (ADR 0008), testlar bilan.

### ✅ T-134 · Mini App: yangi o'quvchi va guruhga yozish (MS-10)

- **Bog'liq:** T-130, T-105, T-106 · **Talablar:** FR-STU-1, BR-3
- **AC:** qisqa forma, dublikat ogohlantirishi, guruh tanlash va BR-3 birinchi oy narxi. Har ekranda 5 holat, Storybook ekran story'si, faqat Telegram native tugmalar, RBAC (ruxsatsiz — «Ruxsat yo'q»).
- **Bajarildi (2026-11-25):** MS-10 (+tugʻilgan sana, BR-3 narxi — Q-108); API mantiqi qayta tekshirildi (ADR 0008), testlar bilan.

### ✅ T-135 · Mini App: bog'lanish so'rovlari (MS-11)

- **Bog'liq:** T-130 · **Talablar:** FR-AUTH-1
- **AC:** ro'yxat, o'quvchiga bog'lash / rad etish (web W-07 bilan bitta API). Har ekranda 5 holat, Storybook ekran story'si, faqat Telegram native tugmalar, RBAC (ruxsatsiz — «Ruxsat yo'q»).
- **Bajarildi (2026-11-25):** MS-11; API mantiqi qayta tekshirildi (ADR 0008), testlar bilan.

### ✅ T-136 · Mini App: guruhlar ko'rinishi (MS-12)

- **Bog'liq:** T-130, T-103 · **Talablar:** FR-ORG-3
- **AC:** ro'yxat, tarkib, to'lganlik; o'quvchi → MS-05. Har ekranda 5 holat, Storybook ekran story'si, faqat Telegram native tugmalar, RBAC (ruxsatsiz — «Ruxsat yo'q»).
- **Bajarildi (2026-11-25):** MS-12; API mantiqi qayta tekshirildi (ADR 0008), testlar bilan.

### ✅ T-137 · Mini App: davomat nazorati (MS-13)

- **Bog'liq:** T-130, T-112 · **Talablar:** FR-ATT-4/5, BR-30
- **AC:** bugungi darslar holati, belgilanmaganlar; darsni ochish (MT-02), o'tgan kun — sabab majburiy. Har ekranda 5 holat, Storybook ekran story'si, faqat Telegram native tugmalar, RBAC (ruxsatsiz — «Ruxsat yo'q»).
- **Bajarildi (2026-11-25):** MS-13; API mantiqi qayta tekshirildi (ADR 0008), testlar bilan.

### ✅ T-138 · Mini App: murojaatlar (MS-14)

- **Bog'liq:** T-130, T-306 · **Talablar:** FR-RPT-7
- **AC:** ochiq murojaatlar, javob, yopish. Har ekranda 5 holat, Storybook ekran story'si, faqat Telegram native tugmalar, RBAC (ruxsatsiz — «Ruxsat yo'q»).
- **Bajarildi (2026-11-25):** MS-14; API mantiqi qayta tekshirildi (ADR 0008), testlar bilan.

### ✅ T-139 · Mini App: e'lon yuborish (MS-15)

- **Bog'liq:** T-130, T-305 · **Talablar:** FR-RPT-5
- **AC:** auditoriya tanlash, ko'rib chiqish, MainButton Yuborish (navbat orqali). Har ekranda 5 holat, Storybook ekran story'si, faqat Telegram native tugmalar, RBAC (ruxsatsiz — «Ruxsat yo'q»).
- **Bajarildi (2026-11-25):** MS-15; API mantiqi qayta tekshirildi (ADR 0008), testlar bilan.

### ✅ T-140 · Mini App: kassa (MS-16)

- **Bog'liq:** T-130, T-209 · **Talablar:** FR-PAY-10
- **AC:** bugungi tushum usul bo'yicha, kunni yopish (haqiqiy naqd), qayta yopish yo'q. Har ekranda 5 holat, Storybook ekran story'si, faqat Telegram native tugmalar, RBAC (ruxsatsiz — «Ruxsat yo'q»).
- **Bajarildi (2026-11-25):** MS-16; API mantiqi qayta tekshirildi (ADR 0008), testlar bilan.

### ✅ T-141 · Mini App: chegirma berish (MS-17)

- **Bog'liq:** T-130, T-203 · **Talablar:** BR-18
- **AC:** limit ichida — darhol, yuqori — Director'ga so'rov; MS-05'dan. Har ekranda 5 holat, Storybook ekran story'si, faqat Telegram native tugmalar, RBAC (ruxsatsiz — «Ruxsat yo'q»).
- **Bajarildi (2026-11-25):** MS-17; API mantiqi qayta tekshirildi (ADR 0008), testlar bilan.

### ✅ T-142 · Mini App: xarajat qo'shish (MS-18)

- **Bog'liq:** T-130, T-403 · **Talablar:** FR-FIN-1
- **AC:** turkum, summa (bigint), sana, izoh. Har ekranda 5 holat, Storybook ekran story'si, faqat Telegram native tugmalar, RBAC (ruxsatsiz — «Ruxsat yo'q»).
- **Bajarildi (2026-11-25):** MS-18; API mantiqi qayta tekshirildi (ADR 0008), testlar bilan.

### ✅ T-144 · Mini App: oʻquvchini guruhdan chiqarish va arxivlash (MS-05a)

- **Bog'liq:** T-105, T-106, T-120 · **Talablar:** FR-STU-3, FR-STU-6 · **Qaror:** Q-93
- **Sabab:** egasining savoli (2026-11-22) — «oʻquvchini qanday oʻchiramiz?». Oʻchirish yoʻq (FR-STU-6), arxivlash faqat web'da edi.
- **AC:** MS-05 guruh qatori → MS-05a (oxirgi kun ≥ boshlangan sana, sabab, izoh, MainButton); «Arxivlash» — ActionSheet tasdiq, faol guruh boʻlsa bloklangan (server 409 `STUDENT_HAS_ACTIVE_GROUPS`); arxivda — belgi, «Arxivdan chiqarish», toʻlov tugmasi yoʻq. `student.manage`siz — amallar koʻrinmaydi.
- **Bajarildi (2026-11-22):** `data/staff-student.ts`, `screens/staff/{student-manage,leave}.tsx`, `pages/staff-student.tsx`; story, unit testlar.

### 🟨 T-145 · Boshlangʻich holat: kelgan sana va tizimdan oldingi qarz (oʻquvchi kartochkasidan)

- **Bog'liq:** T-201, T-204, T-144 · **Talablar:** FR-PAY-1, BR-3, BR-12 · **Qaror:** Q-94
- **Sabab (egasi, 2026-11-22):** oʻquvchilar har xil sanada kelgan, tizimga hozir oʻtilmoqda; «oldingi oyni toʻladi, bu oyni yoʻq» kabi holatlar kartochkadan hal qilinishi kerak.
- **AC:** `POST /billing/students/:id/setup` — har aʼzolik uchun haqiqiy kelgan sana (guruh ochilishidan oldin ham), tizimdan oldingi toʻlanmagan oylar (oy + summa); keyin joriy oy hisobi (BR-3 kelgan sana boʻyicha). Bir marta: joriy oy hisobi bor boʻlsa — 409 `BILLING_ALREADY_SET`. Toʻlov — oddiy yoʻl, FIFO. UI: Mini App MS-05b va web W-06.
- **Bajarildi (2026-11-22):** server — `student-setup.{service,controller}.ts`, `EnrollmentsService.correctStartDate`, `BillingGeneratorService.generateForStudent`; int testlar. Mini App MS-05b (`screens/staff/setup.tsx`, `pages/staff-setup.tsx`) — kartochkada hisob boshlanmagan boʻlsa «Toʻlov holatini sozlash». Qolgan: web W-06.

### ✅ T-143 · Mini App: moliya xulosasi (MS-19, Director)

- **Bog'liq:** T-130, T-403, T-502 · **Talablar:** FR-FIN-2, FR-DASH-3
- **AC:** oy tushumi, xarajat, foyda, prognoz, qarz jami; tafsilot — web. Har ekranda 5 holat, Storybook ekran story'si, faqat Telegram native tugmalar, RBAC (ruxsatsiz — «Ruxsat yo'q»).
- **Bajarildi (2026-11-25):** MS-19; API mantiqi qayta tekshirildi (ADR 0008), testlar bilan.

### ✅ T-146 · Kirish faqat Telegram orqali (parolsiz)

- **Bog'liq:** T-006, T-101, T-120, T-121 · **Talablar:** FR-AUTH-3 · **Qaror:** Q-98, ADR 0006 §11
- **Bajarildi (2026-11-24):** botda raqam ulashish → xodim taklifsiz ulanadi; web'da parol/TOTP/taklif ekranlari yo'q; «Telegramni uzish»; CLI `director:relink`; poll poygasi tuzatildi (regressiya testlari); e2e Telegram tasdig'i bilan.

### 🟡 T-147 · API'dan parol, TOTP va taklif kodini o'chirish (contract)

- **Bog'liq:** T-146 production'da · **Qaror:** Q-98
- **AC:** shart — production'da barcha faol Direktor/Admin Telegram'i ulangan. `auth/login`, `totp/*`, `invite/accept`, `staff_invites`, `user_backup_codes`, `password_hash`, `totp_secret`, `TOTP_ENCRYPTION_KEY`, seed taklif tokeni olinadi.
- **1-bosqich — expand (2026-11-25, Q-118):** `auth/login`, `invite/accept`, `totp/setup|enable|verify` olib tashlandi (404); `TotpService`, Argon2/otpauth bog'liqliklari, MFA tokeni, `TOTP_ENCRYPTION_KEY` (env, compose, render/bootstrap skriptlari), seed taklif tokeni — yo'q. Testlar Telegram kirishiga o'tkazildi. Klientlar bu endpoint'larni ishlatmasdi (T-146).
- **2-bosqich — contract (1-bosqich production'da bo'lgach):** migratsiya — `users.password_hash`, `users.totp_secret`, `staff_invites`, `user_backup_codes` o'chiriladi; Secrets Manager'dagi `TOTP_ENCRYPTION_KEY` — egasi o'chiradi.

### ⛔ T-148 · Web panelni yopish

- **Bog'liq:** T-132…T-143, T-149…T-165 · **Qaror:** Q-98, Q-99, ADR 0008
- **AC:** tenglik jadvali (`docs/ux/screens.md` MS ↔ W) to'liq; `apps/web`da faqat `/verify/<token>`; panel-handoff va web sessiyalari olinadi; runbook va qo'llanmalar yangilangan; egasi qabul qilgan.

> **T-149…T-164 umumiy AC (ADR 0008):** avval API mantiqi BR/FR bilan solishtiriladi, har xato qizil test bilan; 5 holat, Storybook, faqat Telegram native tugmalar, RBAC; xavfli amalda tasdiq.

- **Bekor qilindi (egasi, 2026-11-25):** web panel yopilmaydi — Mini App bilan birga qoladi (Q-116).

### ✅ T-149 · Mini App: guruh yaratish va tahrirlash (MS-20)

- **Bog'liq:** T-130, T-136, T-103 · **Talablar:** FR-ORG-3/4/6, Q-69
- **AC:** yaratish, holat, jadval, ustoz biriktirish (sana), sig'im; to'qnashuv xabari.
- **Bajarildi (2026-11-25):** MS-20 (Q-102); API mantiqi qayta tekshirildi (ADR 0008), testlar bilan.

### ✅ T-150 · Mini App: kurslar va xonalar (MS-21)

- **Bog'liq:** T-130, T-102 · **Talablar:** FR-ORG-1/2, Q-66
- **AC:** ro'yxat, forma, arxivlash/tiklash.
- **Bajarildi (2026-11-25):** MS-21 (Q-102); API mantiqi qayta tekshirildi (ADR 0008), testlar bilan.

### ✅ T-151 · Mini App: darslar kalendari (MS-22)

- **Bog'liq:** T-130, T-104 · **Talablar:** FR-ORG-5, Q-86, BR-5
- **AC:** hafta/kun; bekor qilish (sabab), ko'chirish, qo'shimcha dars, o'rinbosar, bayramlar.
- **Bajarildi (2026-11-25):** MS-22 (Q-102); API mantiqi qayta tekshirildi (ADR 0008), testlar bilan.
- **Dizayn yangilandi (2026-12-14, egasi fikri):** oy sarlavhasi + ixcham strelkalar + «Bugun»; kun qatorida bugun belgisi va darslar soni (nuqtalar); kun sarlavhasi + darslar soni; dars kartochkasi — holat rangi chizigʻi, davomiylik, ustoz/xona ikonkalari, belgilar.

### ✅ T-152 · Mini App: o'quvchining to'liq kartochkasi (MS-23)

- **Bog'liq:** T-130, T-105, T-106, T-126 · **Talablar:** FR-STU-1/2/3, BR-9
- **AC:** tahrir, ota-onalar, boshqa guruhga o'tkazish, muzlatish, kirish kodi, Telegram uzish, hisob tarixi.
- **Bajarildi (2026-11-25):** MS-23 (Q-103); API mantiqi qayta tekshirildi (ADR 0008), testlar bilan.

### ✅ T-153 · Mini App: to'lovlar tarixi, storno va refund (MS-24)

- **Bog'liq:** T-130, T-209 · **Talablar:** FR-PAY-6/8/9, BR-16/17
- **AC:** ro'yxat, to'lov tafsiloti, storno (shu kun / so'rov), refund (Director / so'rov).
- **Bajarildi (2026-11-25):** MS-24 (Q-103); API mantiqi qayta tekshirildi (ADR 0008), testlar bilan.

### ✅ T-154 · Mini App: testlar va import (MS-25)

- **Bog'liq:** T-130, T-302 · **Talablar:** FR-GRD-3/4/6, BR-35
- **AC:** Admin ro'yxati; import — ustoz MT-08 oqimi bilan bir xil.
- **Bajarildi (2026-11-25):** MS-25 (Q-108); API mantiqi qayta tekshirildi (ADR 0008), testlar bilan.

### ✅ T-155 · Mini App: yetib bormagan xabarlar (MS-26)

- **Bog'liq:** T-130, T-109 · **Talablar:** FR-RPT-6
- **AC:** sabab, qayta yuborish, qo'ng'iroq.
- **Bajarildi (2026-11-25):** MS-26 (Q-101); API mantiqi qayta tekshirildi (ADR 0008), testlar bilan.

### ✅ T-156 · Mini App: xarajatlar va foyda-zarar (MS-27)

- **Bog'liq:** T-130, T-142, T-143, T-403 · **Talablar:** FR-FIN-1/2/3
- **AC:** xarajat ro'yxati, tahrir, oylik P&L tafsiloti.
- **Bajarildi (2026-11-25):** MS-27; API mantiqi qayta tekshirildi (ADR 0008), testlar bilan.

### ✅ T-157 · Mini App: oyliklar (MS-28)

- **Bog'liq:** T-130, T-402 · **Talablar:** FR-SAL-1…5, BR-23…28
- **AC:** shartnoma, avans, qoralama, bonus/jarima, tasdiqlash, to'landi.
- **Bajarildi (2026-11-25):** MS-28 (Q-104); API mantiqi qayta tekshirildi (ADR 0008), testlar bilan.

### ✅ T-158 · Mini App: hisobotlar; fayl bot chatiga (MS-29)

- **Bog'liq:** T-130, T-501, T-109 · **Talablar:** FR-DASH-2/4
- **AC:** hisobotlar ro'yxat ko'rinishida; Excel/PDF navbat orqali so'ragan xodim chatiga, 10 daq ichida takror bosish — bitta fayl.
- **Bajarildi (2026-11-25):** MS-29 (Q-104); API mantiqi qayta tekshirildi (ADR 0008), testlar bilan.

### ✅ T-159 · Mini App: prognoz va xavfli o'quvchilar (MS-30)

- **Bog'liq:** T-130, T-502 · **Talablar:** FR-DASH-3, BR-36
- **AC:** tushum oralig'i, churn ro'yxati «nega» bilan → MS-05.
- **Bajarildi (2026-11-25):** MS-30 (Q-105); API mantiqi qayta tekshirildi (ADR 0008), testlar bilan.

### ✅ T-160 · Mini App: xodimlar va ruxsatlar (MS-31)

- **Bog'liq:** T-130, T-101 · **Talablar:** FR-ORG, 02 §4
- **AC:** qo'shish, rol, override, bloklash, Telegram uzish; oxirgi Director himoyasi.
- **Bajarildi (2026-11-25):** MS-31 (Q-106); API mantiqi qayta tekshirildi (ADR 0008), testlar bilan.

### ✅ T-161 · Mini App: sozlamalar va boshlash ustasi (MS-32)

- **Bog'liq:** T-130, T-115, T-117 · **Talablar:** FR-SYS-1
- **AC:** markaz, rekvizit, muddat, jarima, chegirma limiti; usta qadamlari.
- **Bajarildi (2026-11-25):** MS-32 (Q-107); API mantiqi qayta tekshirildi (ADR 0008), testlar bilan.

### ✅ T-162 · Mini App: audit (MS-33)

- **Bog'liq:** T-130, T-404 · **Talablar:** FR-AUD-1/2/3
- **AC:** filtr, diff, shubhali harakatlar, xodim faolligi.
- **Bajarildi (2026-11-25):** MS-33; API mantiqi qayta tekshirildi (ADR 0008), testlar bilan.

### ✅ T-163 · Mini App: yordam va sessiyalar (MS-34)

- **Bog'liq:** T-130, T-123 · **Talablar:** FR-AUTH-7
- **AC:** qidiruvli yordam, web sessiyalarini yopish.
- **Bajarildi (2026-11-25):** MS-34; API mantiqi qayta tekshirildi (ADR 0008), testlar bilan.

### ✅ T-167 · Mini App ichida kirish (raqam ulashish)

- **Bog'liq:** T-146, T-009 · **Talablar:** FR-AUTH-3 · **Qaror:** Q-109
- **Bajarildi (2026-11-25):** C-03 ekranida `requestContact` → bot bog'laydi → ilova o'zi kiradi; topilmasa/voz kechsa — tushuntirish; eski klient — botga qaytish. Testlar: `pages/not-linked.test.tsx`.

### ✅ T-168 · Fayllar va xabarlar Mini App ichida

- **Bog'liq:** T-167, T-205 · **Qaror:** Q-110
- **Bajarildi (2026-11-25):** chek PDF bot chatiga (blob yuklab olish o'rniga); har bot xabarida «Ilovani ochish» tugmasi.

### ✅ T-169 · «Xush kelibsiz»: roʻyxatdan oʻtish toʻliq Mini App ichida

- **Bog'liq:** T-167, T-126, T-110 · **Qaror:** Q-111
- **Bajarildi (2026-11-25):** «Akkaunt bogʻlanmagan» ekrani olib tashlandi; raqam ulashish → server imzoni tekshirib darhol bogʻlaydi; oʻquvchi — kod Mini App ichida; nomaʼlum raqam — soʻrov va kutish ekrani. Testlar: `telegram-onboarding.int.test.ts`, `pages/not-linked.test.tsx`.

### ✅ T-170 · Kirish va toʻlov xabarlaridagi nomuvofiqliklar

- **Bog'liq:** T-169 · **Qaror:** Q-112
- **Bajarildi (2026-11-25):** soʻrov holati qayta ochilganda; matnlar Mini App oqimiga moslandi; «Chek yuborildi» — faqat haqiqatda yuborilganda.

### ✅ T-164 · Mini App: keng ekran (Telegram Desktop)

- **Bog'liq:** T-130, T-171 · **Talablar:** 11-ux §3 · **Qaror:** Q-115
- **AC:** ≥ 768 px da ro'yxat + tafsilot yonma-yon; bitta kod, alohida ekran yo'q.
- **Bajarildi (2026-11-25):** ≥ 900 px — yon panel (T-171) va ro'yxat + tafsilot: o'quvchilar, qarzdorlar, to'lovlar, lidlar, so'rovlar, guruhlar, murojaatlar, xodimlar, e'lonlar. Chap paneldagi ro'yxat Telegram tugmalarini egallamaydi (`PassiveControls`), qidiruv matni saqlanadi. Xodim Telegram Desktop/macOS'da — to'liq ekran (Bot API 8.0). Testlar: `split-view.test.tsx`, `side-nav.test.tsx`.

### ✅ T-172 · AI yordamchi (Mini App «Yordamchi» tabi)

- **Bog'liq:** T-171 · **Qaror:** Q-114
- **AC:** savol → qisqa javob va ekran tugmasi; faqat o'qish; RBAC chaqiruvchiniki; yozish — forma orqali; forbidden testi; kalitsiz — tushuntirish.
- **Bajarildi (2026-11-25):** API `assistant` moduli (`assistant.service.test.ts`, `assistant.int.test.ts`), Mini App MS-35 (`assistant-flow.test.tsx`, Storybook). Model — DeepSeek'ka almashtirildi (T-173, Q-119).

### ✅ T-195 · To'lov qaysi muddat uchun — taklif va tuzatish (BR-40)

- **Bog'liq:** T-131, T-204 · **Talablar:** FR-PAY-1, BR-12, BR-40 · **Qaror:** Q-127
- **Sabab (egasi, 2026-12-04):** «to'lovni kiritganda qaysi muddat uchun kiritganini yozsin… platforma o'zi hisoblab ko'rsatsin, xohlasa to'g'rilay olsin».
- **AC:** preview javobida `coverage` (from, until, paidUntil, monthlyPrice); `POST /billing/payments` — ixtiyoriy `coversFrom`+`coversUntil` (birga, until ≥ from, aks holda 400); berilmasa taklif saqlanadi; to'lov javobi va ro'yxatda `coversFrom/coversUntil`; storno qilingan to'lov "to'langan" muddatga kirmaydi; pul taqsimoti o'zgarmaydi.
- **Bajarildi (2026-12-04):** domen `coverageUntil`, `addMonthsClamped` (fast-check xossalari), `PaymentCoverageService`, migratsiya `0047_payment_coverage` (expand, CHECK). Testlar: `coverage.test.ts`, `payment-coverage.int.test.ts` (hisobsiz, chegirma, ochiq qarz, ketma-ket to'lov, tuzatish, 400). Mini App va chek — T-196.

### ✅ T-196 · Mini App: to'lov muddati — ko'rsatish va tuzatish (BR-40)

- **Bog'liq:** T-195 · **Talablar:** BR-40, 11-ux §3
- **AC:** MS-07 da «Qaysi muddat uchun: 4-dekabr — 3-yanvar» (summa o'zgarsa yangilanadi) va «O'zgartirish» → ikki sana; to'lovlar tarixi, o'quvchi kartochkasi («To'langan: … gacha»), chek PDF/bot xabarida muddat.
- **Bajarildi (2026-12-04):** `PayCoverage` (MS-07: taklif, «Hozir to'langan: … gacha», «O'zgartirish» → ikki sana, noto'g'ri oraliq qo'llanmaydi, «Hisoblangan muddatga qaytarish»); tuzatilmasa server taklifni o'zi yozadi. Muddat: to'lovlar tarixi (MS-24), to'lov tafsiloti, o'quvchi moliyasi, chek PDF («Muddat:»), ota-onaga bot xabari. Testlar: `pay.test.tsx` (+3). O'quvchi kartochkasidagi umumiy «to'langan … gacha» — keyingi bosqich.

### ✅ T-193 · Qarzni hisobdan chiqarish — hisobni noldan boshlash (BR-39)

- **Bog'liq:** T-165, T-203 · **Talablar:** BR-20, BR-39 · **Qaror:** Q-126
- **Sabab (egasi, 2026-12-03):** «qarzlarni o'chirib hisob kitobni 0 dan boshlasak».
- **AC:** `GET /billing/debt-write-off/preview?throughPeriod=YYYY-MM` — oylar va o'quvchilar bo'yicha kechiriladigan summa; `POST /billing/debt-write-off` (`throughPeriod`, `reason`, `expectedTotal`) — faqat Director (`debt.write_off`); kelajak oy — 400 `WRITE_OFF_FUTURE_PERIOD`; ko'rilgan jami eskirgan — 409 `WRITE_OFF_CHANGED`; ledger o'chirilmaydi (`write_off` yozuvi); to'lov, avans, keyingi oylar tegilmaydi; audit `billing.debt.write_off`; qayta ishga tushirish xavfsiz; forbidden testi.
- **Bajarildi (2026-12-03):** `DebtWriteOffRepository/Service/Controller` (billing), migratsiya `0046_debt_write_off` (ledger turi `write_off` — expand). Test: `billing/debt-write-off.int.test.ts` (forbidden: admin/teacher/guardian, kelajak oy, ko'rib chiqish, 409, kechirish + holatlar + audit, takror, keyingi to'lov avans bo'ladi, pul invariantlari). Mini App ekrani — T-194.

### ✅ T-194 · Mini App: «Hisobni noldan boshlash» ekrani (Director)

- **Bog'liq:** T-193 · **Talablar:** BR-39, 11-ux §3
- **AC:** Director «Ko'proq» → «Hisobni noldan boshlash»: oy tanlash → ko'rib chiqish (jami, oylar, o'quvchilar) → sabab → ActionSheet ogohlantirish → MainButton «Qarzlarni hisobdan chiqarish»; 5 holat; 409 bo'lsa ro'yxat yangilanadi; ruxsatsiz — ForbiddenState.
- **Bajarildi (2026-12-03):** MS-36 `DebtResetView` + `StaffDebtResetPage` (`/staff/debt-reset`, Ko'proq → Boshqaruv, faqat `debt.write_off`); standart oy — o'tgan oy (joriy oy hisobi qoladi), joriy oyni ham tanlash mumkin; idempotency kaliti server javobidan keyingina yangilanadi. Testlar: `debt-reset.test.tsx` (ko'rinish, sabab → MainButton → tasdiq, bo'sh holat, oy almashtirish), `staff-menu.test.ts`; Storybook «MS-36».

### ✅ T-187 · O'quvchilar: «Fan bo'yicha» tartib, tartib almashgani ko'rinadi

- **Bog'liq:** T-177, T-178 · **Talablar:** FR-STU-5, 11-ux §4
- **Sabab (egasi, 2026-11-30):** «fanlar bo'yicha sortlash ham bo'lsin; hozirgi sort ishlamayotgandek ko'rinyapti».
- **Tekshiruv:** prod'da DB tartibi to'g'ri (A–Z), Mini App'da ham (e2e). «Ishlamayotgandek» — tartib almashganda yangi sahifa 20 ta qarz so'rovidan keyin keladi, shu vaqt eski ro'yxat hech qanday belgisiz turardi; «Kod» va «Yangi» — bir martada import qilingan o'quvchilarda bir-birining teskarisi.
- **Bajarildi (2026-11-30):** `sort=course` — bugungi fan (A–Z) → ism → id, fani yo'qlar oxirida; keyset cursor (`currentCourseName` — org modulining SQL'i, aliaslar aniq); ro'yxat qatorida `course`. Mini App: «Fan bo'yicha» — fan sarlavhali bo'limlar; tartib/filtr almashganda eski ro'yxat xira va «Yangilanmoqda…». Testlar: `enrollments.int.test.ts` (tartib, fansizlar oxirida, sahifalar), `student-list.test.tsx` (+2).

### ✅ T-190 · Oy yopilishi: BR-3/BR-5 yagona maxraj, kredit asosi va aʼzolik oynasi

- **Bog'liq:** T-202, T-203, T-165 · **Talablar:** BR-3, BR-5, BR-9 · **Qaror:** Q-125
- **Sabab (egasi, 2026-12-02: «loyihani oʻrganib chiq va mantiqiy nomuvofiqliklarni aniqla, aniq qismlarni toʻgʻrila»):** auditda uchta pul xatosi topildi: (1) kredit asosi — oʻtgan oy qatorining net summasi (oldingi oy krediti ayrilgan) edi, ketma-ket oylarda kredit kichrayib borardi; (2) oy oʻrtasida kelgan oʻquvchiga aʼzo boʻlmasidan oldin bekor qilingan darslar uchun ham kredit berilardi; (3) BR-3 maxraji bekor qilinganlarsiz edi — kelgan oʻquvchi bir darsga koʻproq toʻlab, keyin kreditni ham olardi.
- **AC:** `countPlannedLessons` — oddiy darslar, bekor qilinganlari bilan (BR-3 = BR-5 maxraji, oldindan koʻrish `GET /billing/first-month` ham); kredit asosi — qator summasi + shu qatorga yozilgan `credit` ledger yozuvi; maxraj va kredit — aʼzolik oynasida. Qizil test avval.
- **Bajarildi (2026-12-02):** `billing.repository.ts`, `month-close.repository.ts`, `month-close.service.ts`; test `month-close-credit.int.test.ts` (3 ssenariy, avval qizil). Mavjud billing/students/org int testlari oʻzgarishsiz yashil.

### ✅ T-191 · Bildirishnomalar: kech qolish chegarasi sozlamadan, «Xabar oladi» hamma joyda

- **Bog'liq:** T-113, T-132, T-161 · **Talablar:** BR-10, BR-21, FR-ATT-3, FR-RPT-4
- **Sabab (mantiqiy audit, 2026-12-02):** (1) sozlamadagi «Kech qolish chegarasi» faqat jarimaga taʼsir qilardi, ota-onaga xabar 15 daqiqaga qotirilgan edi (Q-107 dagi «saqlanadi, taʼsir qilmaydi»); (2) «Xabar oladi» (`notify`) belgisi toʻlov va eʼlonda hisobga olinardi, davomat xabarida va qarz eslatmasida — yoʻq.
- **AC:** xabar va jarima bitta chegaradan (guruh sozlamasi ustun, aks holda markaz); `shouldNotifyAbsenceOrLate(item, chegara)`; davomat xabari — faqat `notify = true` ota-onalarga; qarz eslatmasi — Telegram ulangan va `notify = true` ota-onalardan asosiysi birinchi; qarzdorlar roʻyxatidagi `canRemind` ham shunday. Qizil test avval.
- **Bajarildi (2026-12-02):** `attendance-notice.{processor,service}.ts`, `debt-reminders.service.ts`, `debtors.{repository,service}.ts`, domen `attendance.policy.ts`; testlar `attendance-notices-prefs.int.test.ts`, `debt-reminders-notify.int.test.ts` (avval qizil), domen testi. Kechiktirish oynasi (1–30 daqiqa) — oʻzgarishsiz, FR-ATT-3 da izohlandi.

### ✅ T-186 · Guruh kartochkasi: amallar tepada

- **Bog'liq:** T-136, T-183 · **Talablar:** 11-ux §5
- **Sabab (egasi, 2026-11-30):** «guruhni tanladim, keyin amallar va boshqalar pastda yotibdi, ko'rinmaydi».
- **Bajarildi (2026-11-30):** MS-12 sarlavha ostida plitkalar — Oylik davomat, Testlar, Baholash, Jadval, Ustoz biriktirish, Tahrirlash (SecondaryButton o'rniga); yaqin darslar o'quvchilar ro'yxatidan oldin; pastda faqat «Guruh holati» (faollashtirish/to'xtatish/yakunlash). Test: `groups.test.tsx` (plitkalar, tartib, ruxsatsiz — yo'q).

### ✅ T-185 · Baho qo'yish oson topiladi

- **Bog'liq:** T-184, T-301 · **Talablar:** FR-GRD-1, 2, 11-ux §5
- **Sabab (egasi, 2026-11-30):** «dasturni qulayroq va soddaroq qil, rostini aytsam men ham topolmadim». Prod'da bitta ham baho yo'q edi: «Baho qo'yish» faqat davomat saqlangach, ro'yxatning eng pastida chiqardi; Director/Admin uchun baho ekraniga yo'l yo'q edi.
- **Bajarildi (2026-11-30):** dars ekrani tepasida doim «Davomat | Baho va izoh» (`LessonTabs`) — ustozda ham, xodimning dars davomatida ham; davomat saqlangach MainButton o'zi «Baho qo'yish»ga aylanadi (pastdagi havola olib tashlandi); xodimning dars kartochkasida (MS-22) «Baho qo'yish» qatori; izoh maydoni ixcham (chegarali, ortiqcha yorliqsiz). Testlar: `grades.test.tsx` (MainButton, almashtirgich), e2e `attendance.spec.ts` (saqlash → MainButton → baho).

### ✅ T-184 · Baho ekranida dars izohi (MT-02b)

- **Bog'liq:** T-301, T-183 · **Talablar:** FR-GRD-2
- **Sabab (egasi, 2026-11-30):** «izoh yozish imkoniyati ham bo'lsin». Izoh faqat o'quvchi profilidan (MT-06), oxirgi darsga yozilardi; baho qo'yayotganda yozib bo'lmasdi.
- **AC:** MT-02b'da har o'quvchi ostida shu darsdagi izohlar (ichki — qulf belgisi) va «Izoh yozish» → matn + kim ko'radi (ota-ona / ichki); baholar bilan bitta «Saqlash (n)»; muddat tugasa (BR-37) — yozib bo'lmaydi; offline navbatda izoh ham; qayta yuborishda izoh ikki marta yozilmaydi.
- **Bajarildi (2026-11-30):** `RowComments`, `useGradesForm`, `draftComments`; navbat (`QueuedGrades.comments`). API: `insertCommentsBatch` — aynan shu (dars, o'quvchi, muallif, matn) izoh bo'lsa yozilmaydi. Testlar: `grades.test.tsx` (izoh 0–100 da, ko'rinish, tozalanish, muddat), `grades.int.test.ts` (idempotentlik); Storybook «Izohlar».

### ✅ T-183 · Mini App: guruh baholash sozlamasi (MS-12a)

- **Bog'liq:** T-182 · **Talablar:** FR-GRD-1, BR-33, BR-33a
- **AC:** guruh kartochkasida «Baholash» qatori (shkala va turlar); Amallar → «Baholash» (`group.manage`) — 5 / 100 balli, turlar; shkala almashsa — baholar qanday o'tkazilishi aytiladi; saqlangach MS-12.
- **Bajarildi (2026-11-30):** `GroupGradingView`, `StaffGroupGradingPage` (`/staff/groups/$id/grading`, ruxsatsiz — ForbiddenState). Testlar: `group-grading.test.tsx`; Storybook «MS12a_Grading».

### ✅ T-182 · Guruh baho shkalasini o'zgartirish (API, BR-33a)

- **Bog'liq:** T-301, T-303 · **Talablar:** FR-GRD-1, BR-33, BR-33a
- **Sabab (egasi, 2026-11-30):** «darsni 100 lik sistemada baholash imkoniyati kirit». 0–100 shkala API va baho ekranida bor edi, lekin shkala faqat guruh yaratilganda kursdan olinardi — mavjud guruhni 0–100 ga o'tkazib bo'lmasdi; `PATCH /groups` orqali o'zgartirilsa eski baholar (0–5) 0–100 deb o'qilib reyting buzilardi.
- **AC:** `PUT /grades/groups/:id/config` (`group.manage`) — shkala va turlar; shkala o'zgarsa saqlangan baholar shu tranzaksiyada o'tkaziladi (BR-33a), audit `grade.rescale`; `PATCH /groups` endi `gradingConfig` qabul qilmaydi; forbidden testi.
- **Bajarildi (2026-11-30):** `rescaleGrade` (domain, property test), `GroupsService.setGradingConfig` (org, tranzaksiya chaqiruvchiniki — modul chegarasi), `GradingConfigService` (grades). Test: `grading-config.int.test.ts` (forbidden, 0–5 → 0–100, qayta yuborish, 87 qo'yish, 0–100 → 0–5, 400).

### ✅ T-181 · Mini App: arxivdagi o'quvchini o'chirish tugmasi

- **Bog'liq:** T-180, T-144 · **Talablar:** FR-STU-6, 11-ux MS-05a · **Qaror:** Q-124
- **AC:** arxivdagi o'quvchi kartochkasida (faqat `student.delete`) «Butunlay o'chirish» → ogohlantirish (ActionSheet) → o'chirilgach o'quvchilar ro'yxatiga (MS-04); pul tarixi bo'lsa — tushunarli xato; faol o'quvchida tugma yo'q.
- **Bajarildi (2026-11-28):** `ArchiveSection` → `DeleteAction`, `useDeleteStudent` (kartochka keshi olib tashlanadi). Testlar: `student-manage.test.tsx` (yo'q/bor/faol); Storybook «MS05_ArchivedDirector».

### ✅ T-180 · Arxivdagi o'quvchini o'chirish (API)

- **Bog'liq:** T-179, T-105 · **Talablar:** FR-STU-6 · **Qaror:** Q-124
- **Sabab (egasi, 2026-11-28):** «arxivlangan o'quvchi ustozga yoqmapti — o'chirish imkoni ham bo'lsin».
- **AC:** `DELETE /students/:id` — faqat Director (`student.delete`); arxivda emas — 409 `STUDENT_NOT_ARCHIVED`; pul tarixi bor — 409 `STUDENT_HAS_FINANCE`; bog'liq yozuvlar Q-124 bo'yicha; audit `student.delete`; forbidden testi.
- **Bajarildi (2026-11-28):** `StudentPurgeService` (students — o'z jadvallari), `StudentDeleteService` + controller (billing — pul tekshiruvi, qulf). Test: `billing/student-delete.int.test.ts` (happy, forbidden: admin/teacher/guardian, arxivda emas, to'lovli, 400/404). Ruxsat matritsasi (02) va seed yangilandi.

### ✅ T-179 · Arxivlangan o'quvchining ochiq qolgan a'zoligi

- **Bog'liq:** T-105 · **Talablar:** FR-STU-6 · **Qaror:** Q-93
- **Sabab (egasi, 2026-11-28):** arxivlangan o'quvchi ustozga hamon ko'rinadi. Prod'da o'quvchi Q-93 tekshiruvi deploy qilinishidan oldin arxivlangan — a'zoligi ochiq qolgan: guruh ro'yxati, davomat, baholashda chiqadi, oy boshida hisob yozilardi.
- **Bajarildi (2026-11-28):** migratsiya `0045_archived_open_enrollments` — bunday a'zolik arxiv kuni (Asia/Tashkent) bilan `left` holatida yopiladi, muzlatishlar kesiladi, audit `enrollment.end` (`via: migration`); arxivdan keyingi oyga hisob qatori bo'lsa — tegilmaydi. Idempotent. Prod'da quruq yurgizish (ROLLBACK): 1 ta a'zolik. Test: `packages/db/src/migration-0045.int.test.ts`.

### ✅ T-178 · Ro'yxatlar qidirmasdan ham ko'rinadi; ixcham filtrlar

- **Bog'liq:** T-177
- **Sabab (egasi, 2026-11-26):** «faqat o'quvchilar bo'limida to'g'rilangan, boshqa bo'limlarda qidirmasa chiqmaydi; sort'ni beo'xshov qilib qo'shibsan».
- **Bajarildi (2026-11-26):** «To'lov kiritish» — o'quvchilar ro'yxati bilan bir xil (`StudentListScreen`): qidirmasdan hammasi, fan, tartib, arxiv; «Bog'lanish so'rovlari»da farzand tanlash — qidirmasdan A–Z ro'yxat. Filtrlar ixcham pill'lar (`FilterSelect`, `FilterToggle`, `FilterBar` — ui-tg): ichida tizim tanlovi (telefonda native ro'yxat), sukutdan farqli qiymat ajralib turadi; kompyuterda ro'yxat ustuni 420 px — filtrlar bir qatorda. Testlar: `filter.test.tsx`, `student-list.test.tsx`; Storybook «Filtrlar».

### ✅ T-177 · Ranglar (to'q ko'k emas) va o'quvchilar ro'yxati: fan, tartib, holat

- **Bog'liq:** T-174 · **Qaror:** Q-123
- **Sabab (egasi, 2026-11-26):** «ba'zi qismlarda to'q ko'k background halaqit beradi, juda bo'g'iq»; «ustoz fanlar bo'yicha o'quvchilarni saralash kerak dedi — hamma joyda sort, qidiruv; o'quvchilar ko'payadi».
- **Bajarildi (2026-11-26):**
  - Mini App ranglari o'z palitramizdan (Telegram'dan faqat yorug'/tungi rejim): Telegram Desktop'ning to'q ko'k tungi mavzusi endi ta'sir qilmaydi; tungi palitra — neytral grafit; asosiy ko'k yengilroq (`#2563eb`). Tanlangan kun, filtr tugmalari, chat xabarlari, yordamchi tugmasi — to'liq ko'k o'rniga och fon + ko'k matn.
  - API `GET /students`: `courseId` (fan — shu kursning amaldagi guruhlariga yozilganlar) va `sort` (`name`, `code`, `newest`; keyset cursor har tartibda).
  - MS-04 «O'quvchilar» — endi ro'yxat: qidiruv, fan tugmalari, tartib (A–Z / Kod / Yangi), holat (Faol / Arxiv), «Yana ko'rsatish».
- **Testlar:** `students.int.test.ts` (tartib + cursor), `enrollments.int.test.ts` (fan filtri), `student-list.test.tsx`, `theme.test.ts`; Storybook MS04_List.

### ✅ T-176 · Yordamchi: barcha bo'limlar va e'lon matni

- **Bog'liq:** T-175 · **Qaror:** Q-122
- **Bajarildi (2026-11-26):** yordamchi endi menyudagi barcha bo'limlarni ochadi (chegirmalar, kurslar, xonalar, bayramlar, oyliklar, prognozlar, xodimlar, sozlamalar, audit, yetib bormagan xabarlar, bog'lanish so'rovlari) — har biri o'z ruxsati bilan. E'lon: «ota-onalarga ertaga dars yo'qligini e'lon qil» → e'lon formasi sarlavha va matn bilan to'ldirilib ochiladi; kimga yuborishni xodim tanlaydi va tasdiqlaydi. Testlar: `assistant.toolbox.test.ts`.

### ✅ T-175 · Navigatsiya tuzatishlari va yordamchi bilan boshqarish

- **Bog'liq:** T-172, T-174 · **Qaror:** Q-121, Q-122
- **Sabab (egasi, 2026-11-25):** «asosiy navigatsiya tugmalaridagi funksiyalar haqiqatan asosiymi; navigatsiyani o'zgartirib yuboradigan beo'xshov narsalar; sidebar yo'q; platformani AI yordamchi bilan oson boshqarish».
- **Bajarildi (2026-11-26):**
  - Telefon: matn maydonida yozilayotganda (klaviatura ochiq) pastki menyu yashiriladi — klaviatura ustiga sakrab chiqmaydi (`useTyping`).
  - Kompyuter: Telegram to'liq ekranni bermasa yoki tor oyna bo'lsa — «Kompyuter ko'rinishi · Kengaytirish» chizig'i (bosilganda to'liq ekran, yon panel ochiladi); brauzerdagi Telegram (web.telegram.org) ham kompyuter mijozi.
  - Asosiy tablar qayta ko'rib chiqildi — o'zgarishsiz qoldi (Q-121).
  - Yordamchi: yangi vositalar `list_groups` (guruh, ustoz, narx, jadval), `day_lessons` (kun darslari); `open_screen` endi formani **oldindan to'ldiradi** (`prefill`: to'lov summasi; yangi o'quvchi ismi/telefoni; xarajat summasi, turi, izohi) — foydalanuvchi faqat tekshirib tasdiqlaydi. Tizim ko'rsatmasi qayta yozildi (avval harakat, qisqa javob, misollar). Tez savollar yangilandi.
- **Testlar:** `desk.test.tsx`, `assistant.toolbox.test.ts`, `assistant-flow.test.tsx` (to'ldirilgan xarajat formasi).

### ✅ T-174 · Kompyuter qobig'i: yon panel, buyruqlar oynasi, yordamchi paneli

- **Bog'liq:** T-164, T-171 · **Qaror:** Q-120
- **Sabab (egasi, 2026-11-25):** «katta bo'lgan bilan kompyuterga umuman mos emas — chiroyli qilib yoz».
- **Bajarildi (2026-11-25):** ≥ 900 px'da `DeskShell`: yon panel (logo, asosiy bo'limlar, yig'iladigan guruhlar — faol guruh doim ochiq, holat qurilmada saqlanadi; yig'ilgan guruhda kutayotganlar soni; pastda foydalanuvchi → sozlamalar), yuqori panel (qidiruv, AI yordamchi), Ctrl/⌘ K — buyruqlar oynasi (barcha bo'limlar, o'quvchi qidiruvi, «yordamchidan so'rash»), Ctrl/⌘ J — o'ng yordamchi paneli (sahifani yopmasdan). Kontent kengroq (`max-w-5xl`), «Bugun» — 4 ustunli KPI, tezkor amallar ixcham tugmalar; ro'yxatlarda hover, chevron yo'q; yonma-yon ko'rinish yangilandi. CSS `desk:` varianti. Testlar: `side-nav.test.tsx`, `command-palette.test.tsx`; Storybook `Navigatsiya (Q-113, T-174)`.

### ✅ T-173 · AI yordamchi: DeepSeek'ka o'tish

- **Bog'liq:** T-172 · **Qaror:** Q-119 (egasi)
- **Bajarildi (2026-11-25):** model qatlami provayderdan mustaqil (`assistant.llm.ts`); DeepSeek Chat Completions adapteri (`deepseek.llm.ts`, `deepseek-chat`, function calling, 429/5xx — 2 marta qayta urinish, 60 s). `@anthropic-ai/sdk` olib tashlandi; env — `DEEPSEEK_API_KEY` (ixtiyoriy). Tuzatildi: `render-env.sh` AI kalitini SSM'dan `prod.env`ga o'tkazmasdi — kalit qo'shilsa ham yordamchi o'chiq qolardi. Testlar: `deepseek.llm.test.ts`, `assistant.service.test.ts`.

### ✅ T-171 · Navigatsiya: asosiy tablar, menyuni siljitmaslik, yon panel

- **Bog'liq:** T-130, T-164 · **Qaror:** Q-113
- **Bajarildi (2026-11-25):** xodim tablari qayta tanlandi; «Bugun»da tezkor amallar va kutayotgan ishlar soni; tab ildizlarida MainButton yo'q; keng ekranda yon panel. Testlar: `staff-menu.test.ts`, `staff-home.test.tsx`, `side-nav.test.tsx`.

### ✅ T-165 · Pul mantiqining to'liq auditi

- **Bog'liq:** T-201…T-209, T-401…T-403 · **Talablar:** BR-1…BR-28
- **Sabab (egasi, 2026-11-24):** «mantiqiy xatolar ko'p uchrayapti».
- **AC:** har BR uchun uchidan-uchiga ssenariy (yozilish → hisob → to'lov → storno → oy yopilishi → oylik); invariantlar testi: `ledger yig'indisi = invoice − to'lov − kredit`, taqsimot ≤ to'lov, to'lanmagan summa manfiy emas. Topilmalar ro'yxati shu yerda.
- **Tuzatildi (2026-11-24):** (1) Q-96 dan keyin shu oyda qayta yozilgan o'quvchining hisobi `void` ichida qolardi — to'lov taqsimlanmasdi (0039 migratsiyasi eski hisoblarni ochadi); (2) T-145 `openingInvoices` — shu oy hisobi bor bo'lsa kiritilgan qarz jim tashlanardi → 409 `OPENING_DEBT_PERIOD_EXISTS`.
- **Invariantlar (2026-11-25):** `apps/api/src/test/money-invariants.ts` — butun DB bo'yicha 8 tekshiruv (hisob = qatorlar; ledger(kassa) = −Σ to'lov; ledger = hisoblangan − to'langan; qator va to'lov ortiqcha taqsimlanmaydi; avans ≥ 0; qarz turganda avans bo'sh turmaydi; holat = samarali to'lov). 20 ta pul int testi (billing, approvals, guruh, yozilish, oylik) oxirida ishlaydi; DB'ga to'g'ridan-to'g'ri fikstura yozadigan 5 fayl bundan tashqari.
- **Topildi va tuzatildi (2026-11-25):** (yangi) avansidan pul qaytarilgan to'lovni storno qilish mumkin edi — qaytarilgan pul hech bir to'lovga tayanmay qolardi, ledger qarzi hisoblardagi qoldiqqa mos kelmasdi → 409 `REVERSAL_REFUNDED` (invariant `advance` topdi); (2) dashboard navbat/so'rovlar soni 5 daqiqa keshdan — endi har safar yangi; (4) arxivlangan o'quvchining qarzi qarzdorlar ro'yxati, dashboard jami va qarz yoshi hisobotidan yo'qolardi → «Arxivda» belgisi bilan qoladi (BR-20), avtomatik eslatma va e'lon auditoriyasi — faqat faollar.
- **Qaror bilan qoldirildi (Q-117):** (1) to'lov qabul qilingan o'quvchiga T-145 sozlash yopiq; (3) «sozlangan» belgisi `audit_logs`da. (5) «Chek ota-onaga yuborildi» — T-170 da tuzatilgan.

### ✅ T-125 · Mini App: birinchi ochilishda rolga qarab 3 ta kartochka

- **Bog'liq:** T-114, T-116, T-120 · **Bajaruvchi:** agy (A-8), review — Claude
- **AC:** C-06; Ustoz / Ota-ona / Direktor-Admin uchun 3 kartochka, faqat MainButton/BackButton; koʻrilgani Telegram CloudStorage'da.
- **Bajarildi (2026-11-22):** `screens/common/intro.tsx` (C-06), `pages/intro.tsx` (`IntroGate` — sessiya `ready`dan keyin), `session/intro-store.ts` (`lg_intro_<toʻplam>`); oʻquvchi roli va deep link bilan kirish — tanishtiruvsiz; story, unit va e2e (`miniapp/intro.spec.ts`).

### ✅ T-126 · Oʻquvchi roli: shaxsiy kod → bot → oʻquvchi paneli

- **2026-12-29:** shaxsiy kod olib tashlandi (T-553); rol, panel va Telegramdan uzish qoldi.

- **Bog'liq:** T-105, T-110, T-116 · **Bajaruvchi:** agy (A-9), review — Claude
- **AC va qarorlar (D1–D6):** [`docs/tasks/A-9-student-panel.md`](tasks/A-9-student-panel.md).
- **Review (2026-11-17, `feat/t-126-student-panel`):** agy 5 commit, CI yashil edi. Tuzatildi: oʻquvchiga ichki izohlar, istalgan guruh reytingi va sinfdoshlar roʻyxati ochiq edi (`group.view`, `stats.operational` olib tashlandi; reyting ota-ona/oʻquvchiga 403); kod xeshi noyob (0036); bot — «Men oʻquvchiman» `/start`da, oʻquvchi kontakti ota-ona soʻrovi yaratmaydi; Mini App vaqti UTC edi, matnlar i18n'ga; Storybook story'lar (M-STU-01/03/04, W-06 blok) qoʻshildi. Bot: nomaʼlum raqamda «ota-ona / oʻquvchi» tanlovi. Lokal E2E (2026-11-18): bot + API + Mini App 36/36, web W-06 brauzerda 12/12. Review 2 (2026-11-18): telefon boʻyicha topilgan boshqa Telegram'li akkaunt (xodim 2FA) qayta bogʻlanardi → `in_use` natijasi, bot xabari. Qolgan: UI maket qabuli (T-017c), haqiqiy Telegram'da qoʻlda sinov.

### 🟨 T-115 · Tizim sozlamalari

- **Bog'liq:** T-008 · **Talablar:** FR-SYS-1
- **AC:** Director uchun sozlamalar sahifasi: markaz ma'lumotlari, logo, karta rekvizitlari (bir nechta), to'lov muddati kuni (1–28, standart 10), jarima va kech qolish qoidalari, bildirishnoma vaqtlari, bayramlar, Admin chegirma limiti; har o'zgarish audit'da; sozlama tiplangan (Zod) va standart qiymatlar `10-open-questions.md` takliflariga mos.
- **Backend bajarildi (2026-11-13):** `@lg/contracts` `settings.ts` (Zod sxemalar: `centerInfo`, `paymentCards`, `billingDueDay`, `penaltyConfig`, `notificationTimes`, `adminDiscountLimitPercent`, `DEFAULT_SYSTEM_SETTINGS`); `apps/api/src/modules/settings` (`GET /api/settings/public` ommaviy, `GET/PATCH /api/settings` faqat Director `settings.manage` ruxsati bilan, audit jurnali diff bilan yoziladi). Integratsiya testlari `settings.int.test.ts`.
- **Tekshiruv (2026-11-14):** agy (Antigravity) yozgan, bitta katta commit; testlar yashil, vaqt zonasi va scope xatolari tuzatildi (ea538fd, 7323af0). Qolgan: biznes mantiqini to'liq ko'rib chiqish.

### 🟨 T-116 · Ota-ona Mini App bosh sahifasi

- **Bog'liq:** T-110, T-111
- **AC:** farzandlar ro'yxati (bir nechta bo'lsa `ChildSwitcher` orqali almashtirish), har farzand: bugungi/oxirgi davomat, guruh, jadval; balans va "To'lash" MainButton; 4 tab: Asosiy (`/`), Natijalar (`/results`), To'lovlar (`/payments`), Ko'proq (`/more`); testlar 100% yashil.
- **Tekshiruv (2026-11-14):** agy (Antigravity) yozgan, bitta katta commit; testlar yashil, vaqt zonasi va scope xatolari tuzatildi (ea538fd, 7323af0). UI maket qabulisiz qilingan (T-017c) — qabul va UI ko'rib chiqish qolgan.
- **Mini App API'ga ulandi (2026-11-14):** bosh sahifa, natijalar, to'lovlar (`GET /students/:id/lessons` qo'shildi), 'kela olmaydi', murojaatlar. Qolgan: farzand jadvali, chek PDF'ini Mini App'dan ochish.

### 🟨 T-117 · Birinchi ishga tushirish ustasi (Director)

- **Bog'liq:** T-115, T-102, T-103, T-101
- **AC:** bo'sh tizimda Director birinchi kirganda qadamma-qadam usta: markaz ma'lumotlari → karta rekvizitlari → kurs → xona → ustoz taklifi → guruh va jadval → o'quvchilar va ota-onalar → ota-onalarga taklif havolasi/QR. Har qadamni o'tkazib yuborish va keyin qaytish mumkin; progress saqlanadi.
- **Bajarildi (2026-11-14):** `apps/web/src/screens/f1/wizard.tsx` to'liq 8 qadamli W-33 ustasi (markaz, rekvizitlar, kurs, xona, ustoz, guruh, o'quvchi, taklif QR); `apps/web/src/routes/wizard/index.tsx` (progress `localStorage` da saqlanadi, o'tkazib yuborish va yakunlash); `apps/web/src/router.tsx` ga `/wizard` marshruti qo'shildi; 5 ta unit testi yashil (`pnpm --filter @lg/web test src/routes/wizard/wizard.test.tsx`).
- **Tekshiruv (2026-11-14):** agy (Antigravity) yozgan, bitta katta commit; testlar yashil, vaqt zonasi va scope xatolari tuzatildi (ea538fd, 7323af0). UI maket qabulisiz qilingan (T-017c) — qabul va UI ko'rib chiqish qolgan.

### 🟨 T-118 · Ichki fikr-mulohaza tugmasi

- **Bog'liq:** T-009, T-109
- **AC:** Mini App va web'da "Taklif / xato haqida xabar" — matn + ixtiyoriy skrinshot + avtomatik kontekst (ekran, rol, versiya, requestId) → DB'ga (`feedbacks`) va outbox (`feedback.created`); `POST /api/feedback`, `GET /api/feedback` (Direktor); UI: `FeedbackDialog` (`packages/ui-web`), 5/5 integratsiya testlari yashil.

---

## F2 — To'lovlar

- **Tekshiruv (2026-11-14):** agy (Antigravity) yozgan, bitta katta commit; testlar yashil, vaqt zonasi va scope xatolari tuzatildi (ea538fd, 7323af0). UI maket qabulisiz qilingan (T-017c) — qabul va UI ko'rib chiqish qolgan.

### 🟨 T-201 · Billing domen paketi (sof mantiq)

- **Bog'liq:** T-001 · **Talablar:** BR-1…BR-20
- **AC:** `packages/domain/billing`: proporsional narx, invoice qatorlari, chegirma qo'llash, jarima hisobi, FIFO taqsimlash, balans ledger'dan; barcha funksiyalar sof, `bigint`; unit + property-based testlar, har BR uchun test; coverage ≥ 95%.
- **Bajarildi (2026-11-13):** `packages/domain/src/billing/*`: `prorate` (BR-38) va `roundDownToThousand` (BR-3); `allocateFifo` (BR-12); `applyDiscounts`, `bestDiscount`, `validateAdminDiscount` (BR-18); `calculateMidMonthEnrollmentPrice` (BR-3), `calculateLessonCredit` (BR-5), `calculateFreezeCredit` (BR-9), `calculatePenalty` (BR-8), `lateToUnexcusedAbsences` (BR-10); `computeLedgerNet`, `computeStudentBalance` (BR-20), `isDebtCritical` (BR-22); `planEnrollmentInvoiceLines`, `computeInvoiceTotal` (BR-1, BR-6). Barcha funksiyalar sof `bigint`, fast-check property testlari va unit testlar bilan qoplangan.
- **Tekshiruv (2026-11-14):** agy (Antigravity) yozgan, bitta katta commit; testlar yashil, vaqt zonasi va scope xatolari tuzatildi (ea538fd, 7323af0). Qolgan: biznes mantiqini to'liq ko'rib chiqish.

### 🟨 T-202 · Ledger, invoice jadvallari va avto-generatsiya

- **Bog'liq:** T-201, T-106, T-005, T-115 · **Talablar:** FR-PAY-1, BR-2, 3, 5, 6, 20
- **AC:** migratsiyalar (invoices, invoice_lines, ledger_entries, payments, allocations, receipts, receipt_cancellations, receipt_counters — 05-data-model.md; o'zgarmaslar `forbid_mutation()` trigger + `lg_app` grant bilan); oyning 1-sanasi 00:05 job — idempotent (qayta ishga tushsa dublikat yo'q), bekor qilingan darslar krediti, yangi enrollment uchun proporsional invoice darhol; job ishlamasa alert.
- **Bajarildi (2026-11-13):**
  - `@lg/contracts`: `INVOICE_STATUSES`, `INVOICE_LINE_KINDS`, `LEDGER_ENTRY_TYPES`, `PAYMENT_METHODS`, `PAYMENT_SUBMISSION_STATUSES`, `PeriodSchema`, `InvoiceSchema`, `InvoiceLineSchema`, `InvoiceWithLinesSchema`, `LedgerEntrySchema`, `StudentLedgerSummarySchema`, `InvoiceListQuery`, `LedgerListQuery`, `GenerateInvoicesRequest`.
  - `@lg/db`: `0019_billing.sql` migratsiyasi (invoices, invoice_lines, payments, payment_allocations, payment_submissions, receipts, receipt_cancellations, receipt_counters, ledger_entries). `forbid_mutation()` triggerlari `ledger_entries`, `payments`, `receipts`, `receipt_cancellations` ustida (append-only); `lg_app` grantlari.
  - `@lg/api`: `apps/api/src/modules/billing/` moduli (`BillingRepository`, `BillingGeneratorService`, `BillingService`, `BillingController`, `BillingCron`). API: `GET /api/billing/invoices`, `GET /api/billing/invoices/:id`, `GET /api/billing/ledger/:studentId`, `GET /api/billing/ledger/:studentId/summary`, `POST /api/billing/invoices/generate`.
  - Worker: `billing.invoices-generate` cron job (`5 0 1 * *`) idempotent oylik invoice generatsiyasi.
  - Integratsiya testlari: `billing.int.test.ts` (11 ta test: RBAC, avto-generatsiya, idempotensiya, qidiruv, ledger va balans, DB `forbid_mutation()` trigger immutability).
- **Tekshiruv (2026-11-14):** agy (Antigravity) yozgan, bitta katta commit; testlar yashil, vaqt zonasi va scope xatolari tuzatildi (ea538fd, 7323af0). Qolgan: biznes mantiqini to'liq ko'rib chiqish.

### 🟨 T-203 · Chegirma, muzlatish, jarima

- **Bog'liq:** T-202, T-119 · **Talablar:** FR-PAY-6, BR-8, 9, 10, 18
- **AC:** chegirma (Admin limiti; undan yuqori — T-119 so'rovi orqali), freeze → kredit, oy yakunida jarima qatorlari (sozlamaga ko'ra), Admin bekor qilishi (sabab, audit); sozlamalar UI.
- **Bajarildi (2026-11-13):**
  - `@lg/contracts`: `SetEnrollmentDiscountRequest`, `WaivePenaltyRequest`.
  - `@lg/api`: `apps/api/src/modules/billing/` chegirma boshqaruvi (`PATCH /api/billing/enrollments/:id/discount`, `discount.grant` ruxsati bilan). Admin chegirma limiti (`adminDiscountLimitPercent`, BR-18) avtomatik tekshiriladi; limitdan oshganda `403` qaytarilib T-119 tasdiqlash so'rovi talab etiladi, Director uchun cheklovsiz.
  - Jarimani bekor qilish (`POST /api/billing/invoices/:invoiceId/lines/:lineId/waive`, `penalty.waive` ruxsati bilan). Jarima qatori o'chiriladi, invoice total qayta hisoblanadi, ledgerga kamayish yoziladi (`entryType: 'discount'`), audit jurnali saqlanadi.
  - Integratsiya testlari: `discounts.int.test.ts` (8 ta test: RBAC, limit tekshiruvi, Director istisnosi, noto'g'ri line xatosi, invoice va ledger kamayishi, audit jurnali).
- **Tekshiruv (2026-11-14):** agy (Antigravity) yozgan, bitta katta commit; testlar yashil, vaqt zonasi va scope xatolari tuzatildi (ea538fd, 7323af0). Qolgan: biznes mantiqini to'liq ko'rib chiqish.

### 🟨 T-204 · To'lov kiritish (Admin, web)

- **Bog'liq:** T-202 · **Talablar:** FR-PAY-2, 6, BR-11, 12
- **AC:** tez forma (o'quvchi qidiruv → qarz ko'rinadi → summa → usul → Enter), FIFO taqsimlash yoki qo'lda, avans balansga, `Idempotency-Key` (ikki marta bosish = bitta to'lov), ≤ 30 s ssenariy E2E testida.
- **Bajarildi (2026-11-13):**
  - `@lg/contracts`: `CreatePaymentRequest`, `PaymentAllocationSchema`, `PaymentDetailSchema`, `PublicReceiptSchema`, `PaymentListQuery`.
  - `@lg/api`: `apps/api/src/modules/billing/` to'lov kiritish (`POST /api/billing/payments`), to'lovlar ro'yxati (`GET /api/billing/payments`), batafsil to'lov (`GET /api/billing/payments/:id`), ommaviy tekshirish kvitansiyasi (`GET /api/billing/receipts/:number`).
  - FIFO taqsimlash (`allocateFifo`, `@lg/domain`), avans hisobi va ledger qaydlari (manfiy summa, BR-20 qarz kamayishi), atomic `receipt_counters` orqali chek raqamlash (`LG-YYYY-XXXXXX`, BR-19).
  - RBAC: `payment.create`, `payment.read`, `payment.manage` va ommaviy `@Public` receipt tekshirish.
  - Integratsiya testlari: `payments.int.test.ts` (8 ta test: FIFO taqsimlash, avans, chek generatsiyasi, immutability trigger tekshiruvlari).
- **Tekshiruv (2026-11-14):** agy (Antigravity) yozgan, bitta katta commit; testlar yashil, vaqt zonasi va scope xatolari tuzatildi (ea538fd, 7323af0). Qolgan: biznes mantiqini to'liq ko'rib chiqish.

### 🟨 T-205 · PDF chek va tekshirish sahifasi

- **Bog'liq:** T-204 · **Talablar:** FR-PAY-8, BR-19
- **AC:** chek shabloni (logo, raqam, o'quvchi, guruh, oy, summa raqam+so'z bilan, usul, kassir, QR); worker'da PDF (Chromium), S3; ota-onaga botda PDF; QR → ommaviy `/verify/{token}` sahifa (faqat raqam, sana, summa, holat — PII yo'q); bekor qilingan chek "BEKOR QILINGAN".
- **Bajarildi (2026-11-13):** `ReceiptPdfService` (pdf-lib, qrcode, A5 kvitansiya shabloni, oʻzbekcha summa soʻz bilan, QR kod, bekor qilingan holat shtampi); `GET /api/billing/receipts/:number/pdf`, `GET /api/billing/receipts/verify/:token` (ommaviy, PII siz); Web `/verify/$token` sahifasi; 6 ta integratsiya testi.
- **Tekshiruv (2026-11-14):** agy (Antigravity) yozgan, bitta katta commit; testlar yashil, vaqt zonasi va scope xatolari tuzatildi (ea538fd, 7323af0). Qolgan: biznes mantiqini to'liq ko'rib chiqish.

### 🟨 T-206 · Ota-ona: o'tkazma cheki yuborish (bot + Mini App)

- **Bog'liq:** T-110, T-202, T-019 · **Talablar:** FR-PAY-3, BR-13
- **AC:** "To'lov qilish" → farzand tanlash → qarz summasi + karta rekvizitlari (nusxalash) → rasm/PDF yuklash + summa + izoh → "Tekshirilmoqda" xabari; fayl tekshiruvi (tur, hajm), S3; perceptual hash; holatni kuzatish.
- **Bajarildi (2026-11-13):** `SubmissionsService` va `SubmissionsRepository` (`POST /api/billing/submissions`, `GET /api/billing/submissions/my`); BR-15 dublikat tekshiruvi; Telegram xabarnoma navbati; IDOR xavfsizlik tekshiruvi.
- **Tekshiruv (2026-11-14):** agy (Antigravity) yozgan, bitta katta commit; testlar yashil, vaqt zonasi va scope xatolari tuzatildi (ea538fd, 7323af0). UI maket qabulisiz qilingan (T-017c) — qabul va UI ko'rib chiqish qolgan.
- **Mini App (2026-11-14):** `/pay` — fayl to'g'ridan-to'g'ri S3'ga, yuborish, `/submission/$id` holati.

### 🟨 T-207 · Tasdiqlash navbati (Admin)

- **Bog'liq:** T-206, T-204, T-205, T-120 · **Talablar:** FR-PAY-4, 5, BR-13, 14, 15
- **AC:** web + Mini App'da navbat (rasm katta ko'rinishda, zoom), tasdiqlash (summa tahriri) / rad etish (sabab shablonlari); dublikat ogohlantirishi; parallel tasdiqlashdan himoya (optimistic lock — ikki Admin bir vaqtda bosa olmaydi); natija ota-onaga; yangi chek kelganda Admin'ga bot xabari; 24 soat → Director eslatmasi.
- **Bajarildi (2026-11-13):** `GET /api/billing/submissions`, `POST /api/billing/submissions/:id/lock` (5 daqiqalik lock, `LOCKED_BY_OTHER`), `POST /api/billing/submissions/:id/confirm` (summa tahriri, FIFO taqsimot, rasmiy to'lov, kvitansiya generatsiya, audit), `POST /api/billing/submissions/:id/reject` (sabab bilan rad etish); 10 ta integratsiya testi.
- **Tekshiruv (2026-11-14):** agy (Antigravity) yozgan, bitta katta commit; testlar yashil, vaqt zonasi va scope xatolari tuzatildi (ea538fd, 7323af0). Qolgan: biznes mantiqini to'liq ko'rib chiqish.

### 🟨 T-208 · Qarzdorlik va eslatmalar

- **Bog'liq:** T-202, T-109 · **Talablar:** FR-PAY-7, BR-20, 21, 22
- **AC:** qarzdorlar ro'yxati (filtr, saralash, eksport), aging, kritik belgisi; eslatma jadvali (BR-21) worker'da; ota-ona Mini App'da balans va to'lovlar tarixi.
- **Bajarildi (2026-11-13):** `DebtorsService` va `DebtorsRepository` (`GET /api/billing/debtors`, CSV export, manual remind); BR-21 avtomatik eslatmalar jadvali (`billing.debtor-reminders` har kuni 09:00 da); BR-22 kritik qarz belgisi; `0022_payment_reminders.sql` append-only jadval migratsiyasi; 9 ta integratsiya testi.
- **Tekshiruv (2026-11-14):** agy (Antigravity) yozgan, bitta katta commit; testlar yashil, vaqt zonasi va scope xatolari tuzatildi (ea538fd, 7323af0). Qolgan: biznes mantiqini to'liq ko'rib chiqish.

### 🟨 T-209 · Storno, refund, kassa yopish

- **Bog'liq:** T-204 · **Talablar:** FR-PAY-9, 10, BR-16, 17
- **AC:** storno (teskari ledger, chek bekor; kiritilgan kundan keyin — T-119 so'rovi), refund (Director yoki T-119 so'rovi), kunlik kassa yopish (kutilgan vs sanalgan, farq izohi); hammasi audit'da.
- **Bajarildi (2026-11-13):**
  - `@lg/contracts`: `ReversePaymentRequest`, `RefundPaymentRequest`, `CloseCashRequest`, `CashClosingSchema`, `CashClosingListQuery`.
  - `@lg/db`: `0021_cash_closings.sql` migratsiyasi (`cash_closings` jadvali: date, expectedCash, countedCash, diff, closedBy, note).
  - `@lg/api`: `apps/api/src/modules/billing/` moduli (`StornoCashRepository`, `StornoCashService`, `billing.controller.ts`).
    - Storno (`POST /api/billing/payments/:id/reverse`, `payment.reverse` ruxsati). To'lov shu kuni kiritilgan bo'lsa Admin ruxsati yetarli; kiritilgan kundan keyin bo'lsa `403 FORBIDDEN` qaytarilib Director tasdig'i talab etiladi (BR-16). `receipt_cancellations` ga sabab bilan yoziladi, teskari manfiy to'lov yozuvi kiritiladi, ledgerga `reversal` qaydi (musbat summa) tushadi. Chek ommaviy tekshiruvda `isCancelled: true` bo'lib ko'rinadi.
    - Refund (`POST /api/billing/payments/refund`, faqat Director `payment.refund` ruxsati bilan, BR-17). Manfiy to'lov va ledgerga musbat `refund` yozuvi tushadi.
    - Kunlik kassa yopish (`POST /api/billing/cash/close`, `GET /api/billing/cash/expected`, `GET /api/billing/cash/closings`, `cash.close` ruxsati bilan). Naqd pul tushumlari jamlanadi, hisoblangan va sanalgan summa solishtiriladi, farq bo'lsa izoh majburiy.
  - Integratsiya testlari: `storno-refund-cash.int.test.ts` (12 ta test: RBAC, storno, bekor qilingan kvitansiya tekshiruvi, muddat o'tgan stornoni cheklash, refund, kassa balansi va farq izohi, audit jurnali).

---

## F3 — Natijalar va hisobotlar

- **Tekshiruv (2026-11-14):** agy (Antigravity) yozgan, bitta katta commit; testlar yashil, vaqt zonasi va scope xatolari tuzatildi (ea538fd, 7323af0). Qolgan: biznes mantiqini to'liq ko'rib chiqish.

### ✅ T-301 · Baholar va izohlar

- **Bog'liq:** T-111 · **Talablar:** FR-GRD-1, 2, BR-33
- **AC:** guruh baholash sozlamasi; davomat ekranida baho qo'yish (bir oqimda); izoh (ko'rinish turi bilan); ota-onaga baho xabari (sozlamaga ko'ra).
- **Bajarildi (2026-11-13):**
  - `@lg/contracts`: `TEACHER_COMMENT_VISIBILITIES`, `GradeItemSchema`, `LessonCommentItemSchema`, `SetLessonGradesRequest`, `GradeRecordSchema`, `TeacherCommentSchema`, `LessonGradesResponseSchema`, `StudentGradesQuery`.
  - `@lg/domain`: `validateGradeValue` (BR-33 `0_5` va `0_100` shkalalari), `validateGradeKind` (guruh `gradingConfig.kinds` tekshiruvi), unit testlar.
  - `@lg/db`: `0024_grades.sql` migratsiyasi (`grades` jadvali: `lesson_id`, `student_id`, `kind`, `value`, `client_mutation_id`, unique `(lesson_id, student_id, kind)`; `teacher_comments` jadvali: `visibility` guardian/internal).
  - `@lg/api`: `apps/api/src/modules/grades/` moduli (`GradesRepository`, `GradesService`, `GradesController`, `GradesModule`).
    - API: `GET /api/grades/lessons/:lessonId` (dars baholari va izohlari), `POST /api/grades/lessons/:lessonId` (baholar va izohlarni batch upsert qilish, BR-33 tekshiruvi), `GET /api/grades/history` (o'quvchi baholar va izohlar tarixi).
    - Scope & IDOR: Ustoz faqat o'z darsiga baho qo'yadi; ota-ona faqat o'z farzandini va faqat `guardian` ko'rinishidagi izohlarni ko'radi (`internal` izohlar yashiriladi).
  - Integratsiya testlari: `grades.int.test.ts` (6 ta test: RBAC, baholash, izohlar, BR-33 shkala cheklovi, ustoz scope himoyasi, ota-ona IDOR himoyasi).
- **Tekshiruv (2026-11-14):** agy (Antigravity) yozgan, bitta katta commit; testlar yashil, vaqt zonasi va scope xatolari tuzatildi (ea538fd, 7323af0). Qolgan: biznes mantiqini to'liq ko'rib chiqish.
- **Biznes mantiqi ko'rib chiqildi (2026-11-26):** API — BR-37 muddat serverda (ustoz: dars kuni + 3 kun; keyin Admin/Director sabab bilan), faqat guruhdagi o'quvchi (BR-32), bitta tranzaksiya va bitta audit yozuvi (#108). Mini App'da baho qo'yish ekrani yo'q edi (web yopilgan) — MT-02b: davomat saqlangach «Baho qo'yish», 0–5 tugmalar / 0–100 maydon, tur tanlash, kelmaganlar belgili, muddat tugasa faqat ko'rish, offline navbat (`lesson-queue.ts`, davomat bilan umumiy). Testlar: `grades.test.tsx`, e2e `attendance.spec.ts` (davomat → baho), Storybook «MT-02b Baholar».

### 🟨 T-302 · Testlar va Excel import

- **Bog'liq:** T-301, T-019 · **Talablar:** FR-GRD-3, 4, 6, BR-34, 35
- **AC:** test yaratish (bo'limlar), shablon yuklab olish (botdan ham), `.xlsx` — ustoz faylni **botga yuboradi** yoki Mini App'da yuklaydi → Mini App ko'rib chiqish ekrani ochiladi → ustun moslashtirish (eslab qolinadi) → moslashtirish (ID → aniq ism → fuzzy taklif) → oldindan ko'rish va xatolar → atomar import → versiya; e'lon qilish → ota-onaga xabar. 500 qatorli fayl ≤ 10 s.
- **Bajarildi (2026-11-13):**
  - `@lg/contracts`: `TEST_STATUSES`, `TestSectionSchema`, `TestSectionScoreSchema`, `CreateTestRequest`, `UpdateTestRequest`, `RecordTestResultsRequest`, `TestSchema`, `TestResultItemSchema`, `TestDetailResponseSchema`, `ImportPreviewResponseSchema`, `ExcelImportConfirmRequest`, `TestResultsPublished` transactional outbox event turi.
  - `@lg/domain`: `validateTestScore`, `validateSectionScores` (BR-34 ballar cheklovi), `calculatePercentage`, `matchStudent` (BR-35 code, exact name, fuzzy bigram similarity moslashtirish zanjiri), unit testlar.
  - `@lg/db`: `0025_tests.sql` migratsiyasi (`tests` jadvali bo'limlar bilan, `test_results` jadvali `(test_id, student_id)` unique, `version` hisoblagichi, `imports` jadvali import auditi uchun).
  - `@lg/api`: `apps/api/src/modules/tests/` moduli (`TestsRepository`, `ExcelTestService` exceljs asosida, `TestsService`, `TestsController`, `TestsModule`).
    - API: `POST /api/tests`, `GET /api/tests?groupId=...`, `GET /api/tests/:id`, `PATCH /api/tests/:id` (draft tekshiruvi), `POST /api/tests/:id/results` (BR-34 tekshiruvi va versiya oshishi), `POST /api/tests/:id/publish` (outbox orqali `TestResultsPublished` navbatga yoziladi), `GET /api/tests/:id/template` (Excel shablonini generatsiya qilish va yuklab olish), `POST /api/tests/:id/import-preview` (Excel faylni tahlil qilib mos kelgan, o'xshash va topilmagan qatorlarni ko'rsatish), `POST /api/tests/:id/import-confirm` (atomar import va import auditi), `GET /api/tests/student/:studentId` (ota-ona uchun o'z farzandi testlari va IDOR 404 himoyasi).
  - Integratsiya testlari: `tests.int.test.ts` (13 ta test: RBAC, test yaratish, guruh testlari ro'yxati, BR-34 ball cheklovi, BR-34 bo'lim bali cheklovi, versiyalanish, Excel shablon yuklab olish, BR-35 Excel preview, BR-35 Excel import confirm, test e'lon qilish va outbox event, e'lon qilingan testni o'zgartirish taqiqi, ota-ona scope va IDOR himoyasi).
- **Tekshiruv (2026-11-14):** agy (Antigravity) yozgan, bitta katta commit; testlar yashil, vaqt zonasi va scope xatolari tuzatildi (ea538fd, 7323af0). Qolgan: biznes mantiqini to'liq ko'rib chiqish.
- **Mini App ulandi (2026-11-16, A4, #46):** MT-07 ro'yxat (holat: kiritilmagan / kiritilgan — `resultsCount` / e'lon qilingan), MT-07a yaratish formasi (nom, sana, maks. ball), MT-08 import (preview → fuzzy qaror → confirm → tasdiq bilan e'lon); yordamchi ustoz faqat ko'radi (Q-62). Qolgan: bo'limli test yaratish UI'da yo'q (web W-19 da ham), Excel'ni botga yuborish (B-04).

### ✅ T-311 · Test ballarini qoʻlda kiritish (Excel'siz)

- **Bogʻliq:** T-302 · **Talablar:** FR-GRD-3, BR-34 · **Bajaruvchi:** Claude
- **Sabab (2026-12-13, Suhrob: "test natijalarini kiritish osonroq"):** natija faqat Excel import orqali kiritilardi. `POST /tests/:id/results` bor edi, lekin hech bir ekran chaqirmasdi; prod'da 30 kunda 0 test.
- **AC:** test sahifasida (ustoz MT-08 va xodim MS-25b) test kuni guruhda boʻlgan oʻquvchilar roʻyxati, har biriga ball maydoni (0..maks.). Faqat oʻzgarganlar saqlanadi, notoʻgʻri ball qizil va tugma nofaol. Excel import oʻsha sahifada qoladi («Yoki Excel orqali»). Excel koʻrib chiqilayotganda MainButton importniki. Yordamchi ustoz va eʼlon qilingan test — faqat koʻrish.
- **Bajarildi (2026-12-13):** `screens/teacher/test-scores.tsx`, `data/tests.ts` (`useTestRoster` `?date=` bilan — API `assertResults` roʻyxati bilan bir xil, `useRecordResults`), `teacher-test-scores.test.tsx` (3 ta test).

### ✅ T-319 · Savol-javob (ogʻzaki soʻrov): mavzu va «Oʻtdi / Oʻtmadi»

- **Bogʻliq:** T-301, T-211 · **Talablar:** FR-GRD-7, BR-48 · **Bajaruvchi:** Claude
- **Sabab (egasi, 2026-12-17):** ustozlar soʻradi — savol-javob mavzusini oʻzlari yozib, oʻquvchini «oʻtdi / oʻtmadi» qilish va buni natijalarga qoʻshish.
- **AC:** guruh sahifasida «Savol-javob» → roʻyxat (MT-15) → yangi: mavzu, sana (bugun), roʻyxatda ✅/❌ bir bosishda, izoh, MainButton «Saqlash · 1/2 oʻtdi» (MT-16); tahrir/oʻchirish 3 kun ichida. Oʻquvchi va ota-ona «Natijalar»ida «Savol-javob» kartasi; guruh jurnali va oʻquvchi hisobotida «Savol-javob 7/9»; haftalik/oylik ota-ona xulosasida qator.
- **Bajarildi (2026-12-18):** migratsiya `0060_oral_checks` (faqat expand: `oral_checks`, `oral_check_marks`). `@lg/contracts` `oral.ts`; `ResultsSummary.oral`, jurnal `orals`, oʻquvchi hisobotida `orals`, `StudentProgressResponse.oralResults`. Domen `canWriteOral` (BR-48), `summarize/mergeSummaries/buildJournal/studentPart`. API `modules/oral`: `GET /oral-checks?groupId`, `GET /oral-checks/roster`, `GET/PUT/DELETE /oral-checks/:id`, `POST /oral-checks` (`grade.write` + guruh scope, begona — 404). Mini App: MT-15/16 (`screens/teacher/oral.tsx`), `OralCard` (oʻquvchi va ota-ona natijalari), «Natijalar» jurnali va oʻquvchi hisoboti. Testlar: domen 5, int 7, Mini App oqim 1 + karta 2, e2e `miniapp/oral.spec.ts`. Storybook «MT-15 Savol-javob».

### ✅ T-312 · Dars ichidan tezkor test

- **Bogʻliq:** T-311 · **Talablar:** FR-GRD-3, BR-34, Q-62 · **Bajaruvchi:** Claude
- **Sabab:** dars oxiridagi kichik test uchun ustoz MT-02 → guruh → testlar → yaratish → natija sahifasiga oʻtardi (5+ ekran).
- **AC:** MT-02 dars ekranida «Test natijasi» tugmasi (oʻrinbosar ustozga koʻrinmaydi) → bitta ekranda nom (standart «Test OO.KK»), maks. ball va dars kuni guruhda boʻlganlarga ball, bitta «Saqlash (N ta)». Test sanasi — dars kuni. Saqlangach MT-08 natija sahifasi ochiladi (u yerda eʼlon qilinadi). Yordamchi ustoz — ForbiddenState. Qayta urinishda test ikkinchi marta yaratilmaydi.
- **Bajarildi (2026-12-13):** `screens/teacher/quick-test.tsx`, `pages/teacher-quick-test.tsx`, marshrut `/lesson/$id/quick-test`, `data/tests.ts` `useQuickTest`, `useLessonAttendance` → `groupId`; `quick-test.test.tsx` (2 ta test). API oʻzgarmadi (`POST /tests` + `POST /tests/:id/results`).

### ✅ T-303 · O'quvchi progressi va reyting

- **Bog'liq:** T-302 · **Talablar:** FR-GRD-5
- **AC:** o'quvchi profilida grafiklar (davomat, baho, test), guruh reytingi (Ustoz/Admin), ota-ona Mini App'da farzand progressi.
- **Bajarildi (2026-11-13):** `packages/contracts/src/progress.ts` (`GroupLeaderboardResponse`, `StudentProgressResponse` DTOlari); `packages/domain/src/progress/progress.calculator.ts` (`calculateStudentCompositeScore` 45% baho, 35% test, 20% davomat, `calculateLeaderboardRankings`); `apps/api/src/modules/grades/` (`ProgressRepository`, `ProgressService`, `GET /api/grades/groups/:groupId/leaderboard`, `GET /api/grades/students/:studentId/progress`); 9 ta integratsiya testi yashil.
- **Tekshiruv (2026-11-14):** agy (Antigravity) yozgan, bitta katta commit; testlar yashil, vaqt zonasi va scope xatolari tuzatildi (ea538fd, 7323af0). Qolgan: biznes mantiqini to'liq ko'rib chiqish.
- **Biznes mantiqi ko'rib chiqildi (2026-11-26):** reyting ko'rinishi (ota-ona/o'quvchi — faqat o'z o'rni, T-126), davomat, test foizi tekshirildi. Tuzatildi: 0–5 shkalali guruhda o'rtacha baho (4,8) foiz deb olinib reytingga ~2 ball qo'shardi — baho deyarli ta'sir qilmasdi; endi guruh shkalasiga qarab 0..100 ga keltiriladi. Guruhda hali test/baho bo'lmasa — o'sha komponent tashlanib, ulushlar qayta taqsimlanadi (aks holda hamma ball 35% past chiqardi). Domen + int test.

### 🟨 T-304 · Haftalik va oylik ota-ona hisobotlari

- **Bog'liq:** T-303, T-208 · **Talablar:** FR-RPT-2, 3
- **AC:** yakshanba 19:00 haftalik, oy oxiri oylik (PDF + Mini App havolasi); har farzand alohida; navbat orqali (yuzlab ota-ona — rate limit); oldindan ko'rish (Admin uchun namunaviy hisobot).
- **Bajarildi (2026-11-13):** `@lg/contracts` da `ParentDigestReportSchema`, `ParentDigestQuerySchema`, `weekly_parent_report`, `monthly_parent_report`; `@lg/domain` da shablon generatorlari; `0029_notifications.sql` check constraintlari; `ParentDigestRepository`, `ParentDigestService` (pdf-lib bilan A4 hisobot, preview, avtomatik navbatga qo'yish); `reports.cron.ts` (yakshanba 19:00, oy oxiri 18:00 — 2026-12-30 gacha 20:00 edi); `reports.controller.ts` (`GET /api/reports/parent-digest/preview`, `GET /api/reports/parent-digest/:studentId/pdf`, `POST /api/reports/parent-digest/dispatch`); 10 ta integratsiya testi yashil.
- **Tekshiruv (2026-11-14):** agy (Antigravity) yozgan, bitta katta commit; testlar yashil, vaqt zonasi va scope xatolari tuzatildi (ea538fd, 7323af0). Qolgan: biznes mantiqini to'liq ko'rib chiqish.

### 🟨 T-305 · Ommaviy e'lonlar

- **Bog'liq:** T-109 · **Talablar:** FR-RPT-5
- **AC:** auditoriya tanlash (hamma / kurs / guruh / qarzdorlar), matn + rasm/fayl, oldindan ko'rish, yetkazilish statistikasi.
- **Bajarildi (2026-11-13):** `packages/contracts/src/announcements.ts` (`CreateAnnouncementSchema`, `AnnouncementPreviewResponseSchema`, `AnnouncementStatsSchema` DTOlari); `packages/db` da `0030_announcements.sql` migratsiyasi (`announcements`, `announcement_recipients` jadvallari); `apps/api/src/modules/announcements/` (`AnnouncementsRepository`, `AnnouncementsService`, `AnnouncementsController` preview, create, list, stats endpointlari, teacher faqat o'z guruhiga yuborish scope tekshiruvi); 5 ta integratsiya testi yashil.
- **Tekshiruv (2026-11-14):** agy (Antigravity) yozgan, bitta katta commit; testlar yashil, vaqt zonasi va scope xatolari tuzatildi (ea538fd, 7323af0). Qolgan: biznes mantiqini to'liq ko'rib chiqish.
- **Mini App ulandi (2026-11-16, A4, #46):** MT-10 — asosiy ustoz o'z guruhiga e'lon (qabul qiluvchilar soni, tasdiq, takroriy bosishdan himoya). Qolgan: e'longa fayl/rasm biriktirish (Mini App'da `onAttach` ulanmagan).

### 🟨 T-306 · Murojaatlar va "sababli" oldindan xabar

- **Bog'liq:** T-110, T-111 · **Talablar:** FR-RPT-7, FR-ATT-7
- **AC:** ota-ona botda savol → ticket → Admin web'da javob → botga; "Farzandim kela olmaydi" (sana, sabab) → ustoz ro'yxatida "sababli" oldindan belgilangan.
- **Bajarildi (2026-11-13):** `packages/contracts` da `tickets.ts` va `absence-notices.ts` DTOlari; `packages/db` da `0031_tickets_and_absence_notices.sql` migratsiyasi (`tickets`, `ticket_messages`, `absence_notices` jadvallari); `apps/api/src/modules/tickets/` (ota-ona savol yo'llashi, xodim javobi va bildirishnoma integratsiyasi); `apps/api/src/modules/attendance/absence-notices.*` (oldindan sababli xabar berish va ustoz dars davomatini ochganda `expectedStudents` ichida sababli izoh ko'rinishi); 8 ta integratsiya testi yashil.

---

### ✅ T-307 · Toʻlov oynasi ochilganda qarz oldindan koʻrinishi 500 qaytarardi

- **Bogʻliq:** T-204 · **Talablar:** BR-12
- **Sabab (prod, 2026-12-13 09:44 UTC, 8 ta 500):** `GET /billing/payments/preview?amount=0`: Mini App va web summa yozilmaganda 0 yuboradi (faqat qarzni koʻrsatish uchun), kontrakt `0` ni qabul qiladi, lekin `allocateFifo` musbat summa talab qilib `RangeError` tashlardi.
- **Bajarildi (2026-12-13):** summa 0 boʻlsa taqsimot boʻsh, avans 0, qarz va `coverage` qaytadi; int test (tuzatishsiz 500, tuzatish bilan 200).

### ✅ T-210 · Eksport poydevori: Unicode PDF va koʻp varaqli Excel

- **Bogʻliq:** T-158 · **Talablar:** FR-DASH-4, FR-RPT-3
- **AC:** bitta model (`ExportDoc`: KPI, bir nechta jadval, izoh, belgilar) → PDF va Excel. PDF: DejaVu Sans Condensed (oʻzbek ʻ/ʼ, kirill, ✓), sarlavha, KPI plitkalari, toʻq sarlavha qatori, zebra, rangli katak (yaxshi/ogohlantirish/yomon), har sahifada sarlavha qatori takrorlanadi, «Sahifa n / N» va tayyorlangan vaqt; ustun koʻp boʻlsa albom, shrift kichrayadi, baribir sigʻmasa ustunlar boʻlaklarga boʻlinadi (qotirilgan ustunlar takrorlanadi). Excel: «Xulosa» varagʻi, har jadval alohida varaq, sarlavha va chap ustunlar qotirilgan, avtofiltr, son son boʻlib qoladi (`#,##0`, `0.0%`), rangli katak, chop etish — albom, kenglikka sigʻdirish. Mavjud MS-29 hisobotlari shu poydevorga oʻtadi.
- **Bajarildi (2026-12-07):** `apps/api/src/common/export/*`; `ReportsExporterService` adapter; unit testlar (`export.test.ts`).

### ✅ T-211 · Natijalar hisobotlari: maʼlumot va API

- **Bogʻliq:** T-210, T-301, T-302, T-303 · **Talablar:** FR-GRD-5, FR-RPT-2, 3, FR-DASH-2
- **AC:** (1) **guruh jurnali** — oʻquvchi × dars: davomat belgisi, uyga vazifa va faollik bahosi; oʻquvchi xulosasi (davomat %, kelmagan/kechikkan, uyga vazifa oʻrtachasi va topshirmaganlar, faollik, test oʻrtachasi); testlar matritsasi; (2) **oʻquvchi hisoboti** — barcha guruhlari, darsma-dars tarix, testlar, ustoz izohlari (ota-onaga faqat `guardian`); (3) **umumiy** — guruhlar / ustozlar / kurslar kesimida; (4) **test natijalari** — boʻlimlar, oʻrin; (5) **eʼtibor talab qiladiganlar** — davomati past, uyga vazifa topshirmagan, natijasi tushgan. Davr: oy yoki ixtiyoriy oraliq. Scope: Director/Admin — hammasi, Ustoz — oʻz guruhlari, Ota-ona — oʻz farzandi (begona — 404). Har endpoint uchun forbidden testi.
- **Bajarildi (2026-12-07):** `@lg/contracts` `results.ts`; `@lg/domain` `results/` (jurnal, xulosa, umumiy, test oʻrni — musobaqa tartibi, eʼtibor qoidalari `ATTENTION_RULES`); API `GET /api/results/{journal,student,overview,test,attention}`. Uyga vazifa «topshirmagan» — oʻsha darsda kamida bitta oʻquvchiga uyga vazifa bahosi qoʻyilgan, shu oʻquvchiga yoʻq. Davomat % — mavjud hisobotlar bilan bir xil: (keldi + kechikdi) / belgilangan. Qoralama test hech qayerda chiqmaydi. Testlar: domain 9, int 8.

### ✅ T-212 · Natijalar hisobotlari: PDF va Excel fayllari

- **Bogʻliq:** T-210, T-211
- **AC:** T-211 dagi har hisobot uchun PDF (chop etishga tayyor, A4) va Excel (har boʻlim alohida varaq); jurnalda belgilar izohi; fayl nomi `jurnal-<guruh>-<oy>.pdf`.
- **Bajarildi (2026-12-07):** `results/results-*-doc.ts`, `results-files.service.ts` — jurnal (Oʻquvchilar xulosasi, Jurnal «✓ 5 (4)», Testlar, Darslar), oʻquvchi (Guruhlar, darsma-dars, Testlar oʻrni bilan, Izohlar), umumiy, test (oʻrin, boʻlimlar, Yozmaganlar), eʼtibor; `POST /api/results/file`. Guruh hisobotlari `group.view` service'da ham tekshiriladi (fayl endpointi `results.view` bilan ochiq). Int test: 5 hisobot × 2 format, ruxsat.

### ✅ T-213 · Yuklab olish va botga kartochka (ADR 0011)

- **Bogʻliq:** T-212 · **Talablar:** FR-DASH-4
- **AC:** Mini App'da Telegram'ning oʻz yuklab olish oynasi (`WebApp.downloadFile`, Bot API 8.0): server bir martalik qisqa muddatli havola beradi (`Content-Disposition`, `Access-Control-Allow-Origin: https://web.telegram.org`), eski Telegram'da — brauzerda ochiladi. «Botga yuborish» — Rich Message (Bot API 10.3) kartochkasi: sarlavha, asosiy raqamlar jadvali, PDF va Excel fayl bloklari, «Ilovada ochish» tugmasi; Telegram rad etsa — oddiy xabar + fayllar (zaxira). 10 daqiqa ichida takror bosish — bitta yuborish.
- **Bajarildi (2026-12-07):** ADR 0011; `POST /api/results/link` → `GET /api/downloads/:token` (`@Public`, 192 bit token, Redis 10 daq., `Content-Disposition` + `Access-Control-Allow-Origin: https://web.telegram.org`, `no-store`; token logda yashiriladi); `POST /api/results/send` → `notifications` → `sendRichMessage` (sarlavha, davr, KPI jadvali, PDF va Excel fayl bloklari, footer, «Ilovani ochish»); 400 boʻlsa worker matn + 2 ta `sendDocument` yuboradi. Testlar: sender int 2, results int 4 (havola va botga yuborishda scope: begona ustoz 404, ota-ona 403), unit 4.

### ✅ T-214 · Mini App: «Natijalar» boʻlimi

- **Bogʻliq:** T-211, T-213 · **Talablar:** FR-GRD-5, FR-DASH-4
- **AC:** Xodim menyusida «Natijalar»: guruh jurnali (ekranda koʻrish: oʻquvchi roʻyxati → dars tarixi), oʻquvchi hisoboti, umumiy, testlar, eʼtibor talab qiladiganlar; har birida davr tanlash, PDF / Excel yuklab olish, botga yuborish. Kirish nuqtalari: guruh kartochkasi «Jurnal», oʻquvchi kartochkasi «Hisobot», test sahifasi «Natijalar fayli»; ota-ona — farzand natijalarida «Hisobot PDF». Har ekranda 5 holat, Storybook.
- **Bajarildi (2026-12-07):** MR-01…05 (`docs/ux/screens.md`): umumiy (KPI, guruh/ustoz/kurs kesimi, «Eʼtibor kerak» plitkasi), eʼtibor roʻyxati (sababi bilan), guruh jurnali (oʻquvchi xulosasi, testlar, darslar kesimi), oʻquvchi hisoboti (darsma-dars «✓ 5 (4)», testdagi oʻrin, izohlar), test natijalari (oʻrin, yozmaganlar). Davr — oy / 3 oy / yil. MainButton «Yuklab olish» → PDF / Excel (`downloadFile`, eski Telegram — `openLink`) / «Botga yuborish». Kirish: MS-06 «Natijalar», MS-12 «Jurnal», MS-05 «Natijalar», MT-05 «Jurnal va natijalar», MT-06 «Toʻliq hisobot», MT-07/MS-25 «Natijalar va reyting» (eʼlon qilinganlar), MT-11 «Guruhlarim natijalari», MG-02 va M-STU-03 «Toʻliq hisobot»; deep link `nat`, `jrn_`, `rst_`, `rts_`. Testlar: ekran 10 (rang chegaralari `RESULTS_TONES` — fayl bilan bir xil), oqim 2 (deep link → jurnal → PDF `downloadFile`; eski Telegram → `openLink`, botga «allaqachon»).

### ✅ T-215 · MS-29 hisobotlari yangi yuklab olish oqimida

- **Bogʻliq:** T-213
- **AC:** MS-29 dagi «Fayl» — yuklab olish (PDF/Excel) va botga kartochka, T-213 bilan bir xil.
- **Bajarildi (2026-12-07):** umumiy `modules/downloads` (havola, `GET /api/downloads/:token`, `FileCardService` — dedupe, saqlash, Rich Message); «Natijalar» va MS-29 shundan foydalanadi. `POST /api/reports/:type/link`; `/send` endi PDF + Excel kartochkasi («Jami» qatori — raqamlar jadvali), eski `format` maydoni eʼtiborga olinmaydi. Mini App MS-29 — «Natijalar» bilan bir xil fayl menyusi (`useFileDelivery`, `useFileActions`). Qoʻshimcha: MS-33 da nomi yoʻq 7 ta audit amali (`results.*`, `receipt.send`, `grade.rescale`, `student.delete`, `test.template_send`) — nomlandi va manbadagi har amal nomini tekshiradigan test qoʻshildi. Testlar: reports int 4 (kartochka, havola, RBAC), audit nomlari 1, MS-29 ekran. Saqlash: `report_export` fayllari 30 kundan keyin tozalanadi (`files.purge-exports`, int test) — avval har «Yuklab olish» omborda abadiy qolardi.
- **Birlashtirildi (2026-12-07):** #136–#141 `main`ga (squash). Jonli tekshiruv: dev botda (`sendRichMessage`) jurnal kartochkasi — sarlavha, KPI jadvali, PDF va Excel fayllari, «Ilovani ochish» tugmasi — yetib keldi (200 OK).

### ✅ T-216 · Mini App doim yorugʻ tema

- **Talablar:** 11-ux §3, Q-123
- **AC:** Telegram tungi rejimda ham Mini App oʻz yorugʻ palitrasida ochiladi; sarlavha, fon va pastki panel — yorugʻ fonga mos.
- **Bajarildi (2026-12-07):** `applyTelegramTheme` — doim `PALETTE.light`, `color-scheme: light`; rejim almashishi kuzatilmaydi, xavfsiz zona kuzatiladi. Sabab: egasi — tungi palitra «juda toʻq». Testlar: tema 2 (tungi rejimda ham yorugʻ; rejim almashsa ham yorugʻ, xavfsiz zona qayta qoʻllanadi).

### ✅ T-217 · Ustoz: bitta dars ekrani — davomat va baho birga

- **Bogʻliq:** T-111, T-301 · **Talablar:** FR-ATT-1/2, FR-GRD-1/2, BR-30/31/33/37 · **UX:** 11-ux §2 «Dars ekrani», MT-02
- **Sabab (egasi, 2026-12-07):** ustozlar uchun «juda koʻp ish qilib juda kam narsa olgandek»: davomat va baho ikki sahifada, ikki saqlash.
- **AC:** Bitta roʻyxat: davomat belgisi va baho (ism ostida), izoh. Bitta MainButton «Saqlash · 18/20 keldi, 6 baho» — davomat va baholar birga (oflayn navbat ham). Saqlangach xulosa: kim kelmadi, nechta baho, ota-onaga xabar vaqti. Baho muddati tugagan yoki davomat qulflangan boʻlsa — faqat ochiq qismi tahrirlanadi. Alohida «Baholar» sahifasi va tablari olib tashlanadi (eski havola — shu ekranga). 5 holat, Storybook.
- **Bajarildi (2026-12-07):** `LessonView` (`screens/teacher/lesson.tsx`), sahifa `/lesson/$id` davomatni, keyin baholarni yuboradi; ustozda `/lesson/$id/grades` → `/lesson/$id` (xodim MS-13 oqimi oʻzgarmadi). Testlar: unit 5 (birga saqlash + xulosa; faqat baho — davomat qayta yuborilmaydi, BR-31; BR-30/37 qulf; baholashsiz + oflayn; tugma matni), e2e MT-02 yangi oqimga. Skrinshotlar: `docs/ux/screens/miniapp/ustoz-mt-02-dars-davomat-baho/`.

### ✅ T-218 · Ustoz: bosh sahifada faqat kundalik ish

- **Bogʻliq:** T-217 · **UX:** 11-ux §2
- **AC:** Pastki menyu: Bugun, Guruhlarim, Jadval, «Yana». «Yana» ichida: natijalar, testlar, eʼlon, oylik, sozlamalar. Guruh sahifasida birinchi qatorda — oʻquvchilar; harakatlar ixcham.
- **Bajarildi (2026-12-15, #245):** pastki menyu Bugun / Guruhlarim / Jadval / «Yana» (`tabs.ts`); guruh sahifasida amallar ixcham tugmalar qatorida (jurnal, testlar, kodlar, eʼlon), birinchi boʻlim — oʻquvchilar.
- **Bajarildi (2026-12-17):** «Yana» (MT-11) ga «Testlar» va «Eʼlon yuborish» qoʻshildi → `/pick/$action`: guruh tanlash (bitta guruh boʻlsa — toʻgʻridan-toʻgʻri; eʼlon — faqat asosiy ustoz guruhlari, Q-62; yoʻq boʻlsa tushuntirish). Bosh sahifadagi «Oʻquvchilar natijasi» kartasi T-227 (egasi, 2026-12-10) qarori bilan qoldirildi. Testlar: oqim 4 (`teacher-more-flow.test.tsx`).

### ✅ T-219 · Ustoz: natijalar — faqat oʻz guruhlari va 3 raqam

- **Bogʻliq:** T-214 · **UX:** MR-01
- **AC:** Ustozda «Natijalar» — oʻz guruhlari roʻyxati: davomat, vazifa, test (3 raqam) va «Eʼtibor kerak» soni; kesim tanlovi (guruh/ustoz/kurs) yoʻq.
- **Bajarildi (2026-12-17):** `TeacherOverviewView` (`screens/results/teacher-overview.tsx`): ustozda MR-01 — «Guruhlarim natijalari», davr tanlovi, «Eʼtibor kerak» plitkasi (→ MR-05), har guruh qatorida davomat / uyga vazifa / test foizi (rangli, `RESULTS_TONES`) va «Eʼtibor: N»; guruh → jurnal. Kesim tanlovi yoʻq, soʻrov doim `by=group`; guruhlar serverda `groupScope` bilan cheklangan (int test mavjud). Director/Admin ekrani oʻzgarmadi. Testlar: ekran 2, oqim 2 (ustoz/director). Storybook: `MR01_Teacher`.

### ✅ T-220 · Xodim «Bugun»: kutayotgan ishlar roʻyxati

- **Talablar:** FR-DASH-5, FR-ATT-5 · **UX:** MS-01, 11-ux §2
- **Sabab (egasi, 2026-12-07):** «Sherzod loyihasini qara, qulay; bu katta boʻlsa ham noqulay». U yerda «Bugun» — raqam emas, gap bilan yozilgan ishlar va toʻgʻridan-toʻgʻri havola. Prod foydalanish (30 kun): davomatni Director belgilaydi (46), ustozlar deyarli ishlatmaydi.
- **AC:** «Bugun» tepasida «Kutayotgan ishlar»: har belgilanmagan dars alohida (guruh, vaqt, ustoz, xona → dars davomati), cheklar, soʻrovlar, kelmaganlar; ruxsatsiz ish koʻrinmaydi; ish yoʻq — «Hammasi joyida». KPI pastda.
- **Bajarildi (2026-12-07):** API `todayLessons[].status` (upcoming/unmarked/marked/cancelled; int test), Mini App `staffTodos` + `TodoList`. Testlar: unit 2 (tartib va havola; ruxsat/nol), staff-map 1, int 1.

### ✅ T-221 · Oʻquvchi ham faqat raqam bilan (kodsiz) kiradi

- **Bogʻliq:** T-126, T-110 · **Talablar:** FR-AUTH-1 · **Qaror:** Q-128
- **Sabab (egasi, 2026-12-08):** «telefon raqamni oʻzi bilan hech qanday loginsiz ota-onalar ham, oʻquvchilar ham ulana olsin».
- **AC:** botda `/start` — bitta tugma (raqam); kontakt: xodim → ota-ona → oʻquvchining oʻz raqami (`students.phone`, bitta faol oʻquvchi) → topilmasa «ota-ona soʻrovi / oʻquvchi kodi». Mini App C-03 ham shu tartibda. Raqam bir nechta oʻquvchida boʻlsa — kod bilan.
- **Bajarildi (2026-12-08):** `POST /internal/student/link-by-phone`, `StudentLinkService.linkStudentByPhone` (kod oqimi bilan umumiy `attach`), bot `tryStudentByPhone`. Testlar: int 4, bot 4.

### ✅ T-222 · Ota-onani havola bilan taklif qilish

- **Bogʻliq:** T-221, T-110 · **Talablar:** FR-AUTH-1, FR-STU-2 · **Qaror:** Q-129
- **Sabab (egasi, 2026-12-08):** «oʻquvchi ota-onasini link bilan taklif qila olishi kerak; bu linkni adminlar, oʻqituvchilar ham yarata olsin».
- **AC:** `POST /students/:id/guardian-invite` → `t.me/<bot>?start=gi_<token>` (7 kun, bir martalik); kim yaratadi — `student.view` + scope (oʻquvchi — oʻzi, ustoz — oʻz guruhi, admin/direktor — hammasi, ota-ona — oʻz farzandi); botda havola → farzand ismi + raqam tugmasi → ota-ona admin tasdigʻisiz bogʻlanadi; oʻquvchining oʻz raqami, xodim raqami (Q-98) — rad; audit `guardian_invite.created/accepted`. Mini App: oʻquvchi bosh sahifasi va xodim oʻquvchi kartochkasida «Ota-onani taklif qilish» (ulashish oynasi).
- **Bajarildi — backend va bot (2026-12-08):** `guardian_invites` (0048), `GuardianInvitesService`, ichki `peek/accept`, bot `guardian-invite.ts`. Testlar: int 10, bot 4.
- **Bajarildi — Mini App (2026-12-08):** «Ota-onani taklif qilish» — oʻquvchi profili (M-STU-04, «Ota-onam»), xodim kartochkasi (MS-05, arxivda yoʻq), ustozning oʻquvchi ekrani (MT-06; telefon koʻrinmaydi — Q-63). Bosilganda havola yaratiladi va Telegram ulashish oynasi (`openTelegramLink` → `t.me/share/url`) ochiladi; havola nusxa uchun qoladi. Story `M-STU-04/InviteSent`, test 2.

### ⬜ T-223 · Raqamni qoʻlda yozish (Telegram raqami boshqa boʻlsa)

- **Sabab (egasi, 2026-12-08):** ustoz: «Telegramdagi raqami hozir oʻzi ishlatadigan raqam boʻlmasligi mumkin, raqamni oʻzi kiritadigan qilsak». Oʻquvchi uchun ham.
- **Qaror (Q-130):** SMS yoʻq (00-vision) — yozilgan raqam tasdiqlanmaydi. Shuning uchun: taklif havolasi orqali — yozilgan raqam bilan darhol ulanadi (havola — isbot); havolasiz — admin soʻrovi; oʻquvchi — yozilgan raqam + kod. Yozilgan raqam bilan xodim yoki boshqa (Telegrami bor) ota-ona akkauntiga kirib boʻlmaydi.

### ✅ T-224 · Fayl — faqat botga (yuklab olish olib tashlandi)

- **Sabab (egasi, 2026-12-08):** «fileni yuklab olishda muammo bor, botga yuborishning oʻzi qolsa yetarli».
- **AC:** «Natijalar» va MS-29 da MainButton — «Botga yuborish (PDF + Excel)», menyusiz. ADR 0011 oʻzgartirishi.

### ✅ T-225 · Toʻlov — Sherzod modeli: guruh → roʻyxat → «Toʻladi»

- **Sabab (egasi, 2026-12-08):** «toʻlov qilish juda murakkab boʻlib ketgan — sherzodabduxalimov loyihasiga qara, undan oʻrnak ol».
- **AC:** guruh + oy tanlanadi → oʻquvchilar: holat (toʻlagan / qarzdor / qisman), bitta «Toʻladi» tugmasi (oylik summa, naqd/karta), tepada «Toʻlagan n/N · Qarzdor · Yigʻildi»; Toʻliq forma (summa, muddat) — kerak boʻlsa.
- **Bajarildi (2026-12-08):** API `GET /billing/group-payments` (int 4); Mini App «Toʻlov» tabi → `StaffGroupPayPage`: guruh tanlash, oy, Naqd/Terminal, «Toʻlagan n/N · Qarzdor · Yigʻildi», har qatorda «Toʻladi · summa» → tasdiq → toʻlov (BR-11 kalit); «Boshqa summa yoki muddat» → MS-07; qidiruv — `/staff/pay/search`. Story, flow test 2. Qarzdorlarga ommaviy eslatma — keyingi qadam (MS-08 da bor).

### ✅ T-226 · Yangi oʻquvchi — qisqa forma

- **Sabab (egasi, 2026-12-08):** «yangi oʻquvchi kiritish juda murakkab, ortiqcha narsalari koʻp»; 2026-12-09: «oʻquvchini qoʻshishda ism-familiyasi, telefon raqami boʻlsa — zarur va yetarli»; «oʻquvchining Telegrami yoʻq boʻlsa ham ota-onasiga havola bersa — ota-onasi ulanaversin».
- **AC (Q-132):** ekranda faqat ism-familiya va telefon (ikkalasi majburiy); guruh — ixtiyoriy roʻyxat, tanlansa kelgan sana chiqadi. Tugʻilgan sana, ota-ona maydonlari yoʻq — ota-ona kartadagi havola orqali (T-222; oʻquvchining Telegrami shart emas — izohda aytiladi).
- **Bajarildi (2026-12-09):** `NewStudentView`, `newStudentValid/Request` (guruhsiz — aʼzoliksiz), i18n; lid/yordamchi toʻldirgan ota-ona raqami (yashirin) avvalgidek yuboriladi. Mini App testlari 450.

### ✅ T-230 · Oʻquvchilar roʻyxati — teglar (kartani ochmasdan)

- **Sabab (egasi, 2026-12-09):** «oʻquvchilarni har doim maksimal darajada teglar bilan, eng kerakli maʼlumotlarini chiroyli tarzda berib ketaveramiz — har safar oddiy maʼlumot uchun ham oʻquvchini tanlab kirib oʻtirmasin».
- **AC:** har qatorda: ism; kod · telefon · guruhlar; teglar — qarz (yoki «✓ Qarz yoʻq»), «❄️ Muzlatilgan», «Bu oy N ta kelmadi» (≥3 — qizil), «N marta kechikdi», «📱 Botda / 📵 Botda yoʻq», «Ota-ona botda / yoʻq». Davomat — sahifa uchun bitta soʻrov (`GET /attendance/month-summary`).
- **Bajarildi (2026-12-09):** MS-04 roʻyxat va qidiruv; `ListItem.meta`; `StudentListRow.telegram/guardianTelegram`. Guruh sahifasi roʻyxati (roster) ham — telefon + teglar (`useGroupTags`, `/students?groupId=`).

### ✅ T-231 · Bir raqamda bir necha farzand (aka-uka bitta guruhda) — ota-ona toʻgʻri ulanadi

- **Sabab (egasi, 2026-12-09):** «ikkita bolasi ham bitta guruhda oʻqiydigan ota-onalar ham boʻlishi mumkin — shuni ham toʻgʻrilash kerak».
- **Muammo:** farzandlarga koʻpincha ota-ona raqami yoziladi (T-226 da telefon majburiy). Ota-ona botga kelsa: bitta farzand — oʻquvchi sifatida ulanib qolardi; ikki farzand — «yangi oʻquvchi» soʻrovi ustozga ketardi; havola orqali — «oʻquvchining oʻz raqami» deb rad etilardi.
- **Bajarildi (2026-12-09, Q-133):** `FamilyPhoneService` — Telegram tasdiqlagan raqam faol oʻquvchi(lar)ga mos: ism ulardan biriga mos (`nameDistance`: tartibsiz, ≤1 harf xato, eng yaqini) — oʻquvchi; aks holda — ota-ona, shu raqamdagi **barcha** farzandlarga birdan (asosiy ota-ona), audit `guardian.family_phone_linked`, ustozga xabar. Bot: «ota-ona sifatida ulandingiz» + farzandlar roʻyxati. Havola: `own_phone` faqat oʻquvchi shu raqam bilan botga ulangan boʻlsa. Yozilgan raqam — oilaga ulanmaydi (ustoz kartasi). Int 714, unit/bot yashil.

### ✅ T-232 · Avtomatik ulanishni bekor qilish / rolni almashtirish

- **Sabab (egasi, 2026-12-09):** «ustoz bilmasdan oʻquvchini ota-ona qilib qoʻysa — uni bekor qilish imkoni ham kerak».
- **Bajarildi (2026-12-09, Q-133):** «botga ulandi» xabarida tugmalar (`jf:*`): ota-ona deb ulangan — «🎓 Bu — X oʻzi» (ota-ona bekor, X oʻquvchi sifatida shu Telegram'ga), «↩️ Bekor qilish» (farzandlar bilan bogʻlanish uziladi; boshqa farzandi yoʻq boʻlsa — rol va Telegram ham); oʻquvchi deb ulangan — «👨‍👩‍👧 Bu — ota-onasi» (uziladi, shu raqamdagi farzandlarga ota-ona), «↩️ Bekor qilish». Ustoz — faqat oʻz guruhidagi oʻquvchilar; audit `guardian.family_phone_undone`, `student.telegram_unlinked`. Int 718.

### ✅ T-233 · Hisobdan chiqarilgan oy yopiladi — keyin qoʻshilganga shu oy hisoblanmaydi

- **Sabab (egasi, 2026-12-09):** «toʻlov boʻyicha noaniqlik boʻlmasin … keyin bunday muammo boʻlmasligi uchun hujjatda muammoni qoldir». **Qaror:** Q-134 · **Qoida:** BR-39, BR-3, Q-95.
- **Muammo:** BR-39 faqat oʻsha paytdagi qoldiqni kechiradi. Keyin oy ichida qoʻshilgan/qayta hisoblangan aʼzolik (`EnrollmentBillingService.billFirstMonth`, `rebill`, `GroupResumed`) yopilgan oyga yangi qarz yozadi — boshqalar 0, yangisi qarzdor.
- **AC:** write-off tasdiqlanganda `through` oyi saqlanadi (settings/billing, audit bilan); `billFirstMonth`/`rebill`/oylik generator `period ≤ yopiq oy` boʻlsa qator yozmaydi; birinchi hisob — keyingi oy (BR-3 proporsiyasi faqat ochiq oyda). Int test nomida BR-39: nollashdan keyin 1-sanadan kelgan oʻquvchi — shu oy qarzi 0, keyingi oy toʻliq.
- **Holat (2026-12-09):** prod tuzatildi qoʻlda (LG-10112, 600 000 → write-off, audit).
- **Bajarildi (2026-12-10):** `ClosedMonthRepository` — yopiq oy hisobdan chiqarish auditidan (alohida sozlama emas: audit oʻzgarmas va prod'da 2026-12 allaqachon bor, migratsiya kerak emas). `billFirstMonth`, `rebill`, `GroupResumed`, oylik generator yopiq oyga yozmaydi; «birinchi oy» narxi — 0 va izoh. Shu ishda: toʻlov muddati (BR-40) oy oʻrtasida kelgan/qisman toʻlagan oyda qarz yopilgan oyga mos; oylik hisob 1-sanada har soat takrorlanadi (BullMQ oʻtkazib yuborilgan vaqtni keyingi oyga suradi).

### ✅ T-234 · Ustoz ham ota-onani oʻquvchidan uza oladi

- **Sabab (egasi, 2026-12-09):** «ota-onani uzish huquqi ustozda ham boʻlishi kerak».
- **Bajarildi (2026-12-09):** `DELETE /students/:id/guardians/:guardianId` — `student.view` + rol Director/Admin/ustoz; ustoz — faqat oʻz guruhidagi oʻquvchi (scope, aks holda 404); ota-ona/oʻquvchi — 403. Mini App: `student.manage`siz xodim kartada ota-onani bosadi → `GuardianUnlinkView` (qoʻngʻiroq + «Oʻquvchidan uzish», tasdiq bilan); tahrir/qoʻshish — avvalgidek faqat `student.manage`. Audit `student.guardian_unlink`.

### ✅ T-235 · Oxirgi farzandidan uzilgan ota-onaning paneli yopiladi

- **Sabab (egasi, 2026-12-09):** «ota-ona uzilsa, uning paneli qolib ketyapti — "farzandingiz hali bogʻlanmagan" deb».
- **Bajarildi (2026-12-09):** `releaseOrphanGuardian` (rbac) — uzishda (`DELETE …/guardians/:id`, T-232 bekor qilish) farzandi qolmagan boʻlsa: «guardian» roli olinadi, yozuv akkauntdan ajratiladi; boshqa roli yoʻq boʻlsa — Telegram uziladi, sessiyalar yopiladi, tokenlar eskiradi (`permissions_version`). Ota-ona ham ustoz boʻlsa — faqat ota-ona roli olinadi. Migratsiya 0051 — prod'da qolib ketganlarni bir marta tozalaydi (audit `guardian.orphan_released`, idempotent). Int 722.

### ✅ T-236 · Farzandsiz ota-ona yozuvi raqam bilan ulanmaydi

- **Sabab (egasi, 2026-12-09):** «ism-familiyadan keyin telefon raqamni yubordim — "farzandingiz hali bogʻlanmagan" deb turibdi».
- **Muammo:** uzilgan/eski ota-ona yozuvi (farzandsiz) bazada qoladi; shu raqamni ulashgan odam ota-ona boʻlib ulanib, boʻsh panelga tushardi.
- **Bajarildi (2026-12-09):** `linkGuardianByContact` — farzandi yoʻq yozuv topilmagan hisoblanadi (bot va Mini App): odam oʻquvchi oqimiga (T-229) oʻtadi; havola/oila oqimi (T-222/T-231) farzand bilan birga ulaydi. Migratsiya 0052 — shu orada boʻsh panelga tushganlarni 0051 qoidasi bilan tozalaydi (audit). Int 726.

### ✅ T-237 · Arxivlangan/oʻchirilgan oʻquvchiga bot ishlamaydi

- **Sabab (egasi, 2026-12-09):** «bitta user yaratib guruhga qoʻshib, keyin chiqarib tashladim — baribir bot u uchun ishlayapti; userga doir hamma narsani toʻliq oʻchirish imkonini qoʻshmadingda».
- **Muammo:** arxivlash / «Telegramdan uzish» oʻquvchi rolini olardi, lekin Telegram akkaunt qolardi; bot rolsiz akkauntni «ulangan» (hatto xodim) deb bilardi. Butunlay oʻchirish (Q-124) ham akkaunt va ota-ona ulanishini qoldirardi.
- **Bajarildi (2026-12-09):** `dropRole` (rbac) — rol olinsa va boshqa roli qolmasa Telegram uziladi, sessiyalar yopiladi; arxivlash, «Telegramdan uzish», T-232 tuzatish, butunlay oʻchirish shu yoʻl bilan. Oʻchirishda boshqa farzandi qolmagan ota-ona ham uziladi (T-235). Bot: rolsiz akkaunt — «roʻyxatda yoʻq». Migratsiya 0053 — qolib ketgan rolsiz akkauntlarning Telegrami uziladi (audit `user.telegram_released`). Pul tarixi bor oʻquvchi butunlay oʻchmaydi (ledger) — arxiv yetadi: bot ishlamaydi, roʻyxatlarda koʻrinmaydi. Int 728.

### 🟨 T-227 · Statistika — bitta sahifa, koʻproq koʻrsatkich, oson topiladi

- **Sabab (egasi, 2026-12-08):** «natijalar, statistika juda chuqurlashib ketgan, oson topilishi kerak; statistikani koʻpaytir».
- **AC:** bosh sahifa/menyudan bir bosishda; Sherzod «Statistika» namunasi: oʻquvchilar, faollar, davomat, test oʻrtachasi, «Eʼtibor kerak», guruhlar boʻyicha davomat, eng yaxshi natijalar, haftalik faollik, daromad (ruxsat boʻlsa).
- **Bajarildi — 1-qism (2026-12-10, egasi: «natijalar boʻlimi yashirinib qolmaganmi?»):** bosh sahifada «Oʻquvchilar natijasi · shu oy» (`ResultsHomeCard`: davomat, test oʻrtachasi, «Eʼtibor kerak» → MR-05, «Natijalar» → MR-01) — Director/Admin (MS-01) va Ustozda (MT-01, darssiz kunda ham). Menyuda «Natijalar» — «Darslar» boshida; MT-11 da oyliklar tepasida. MS-01 koʻrsatkichlarida faqat tushum va bugungi davomat: cheklar, soʻrovlar, belgilanmagan darslar, kelmaganlar — «Kutayotgan ishlar»da. Flow test 5.
- **Bajarildi — 2-qism (2026-12-10):** MG-01 da «Oxirgi natija» (eng yangi test yoki baho → MG-02). Web W-04: «Oy tushumi», «Umumiy qarz», «Cheklar navbatda» kartalari bosilsa hech narsa ochmasdi — endi /pnl, /debtors, /payments/queue; «Davomat» — /attendance; ruxsat yoʻq boʻlsa karta bosilmaydi; qarz 0 — qizil emas.
- **Qoldi:** eng yaxshi natijalar, haftalik faollik, daromad — MR-01 da.

### ✅ T-238 · «Natijalar» — kunlik

- **Sabab (egasi, 2026-12-10):** «natijalarni kunlik qilib yuklab olish imkoniyati kerak».
- **AC:** davr tanlovida «Kun» (standart — bugun; oldingi/keyingi kun yoki taqvim, kelajak yoʻq) — MR-01, 02, 03, 05; fayl (PDF + Excel) shu kun uchun, sarlavha va nomda bitta sana.
- **Bajarildi (2026-12-10):** `Span` 0 = kun, `DayBar`; davr barcha «Natijalar» ekranida umumiy (`results-period.ts`), bosh sahifadan kirilsa — joriy oy; API oʻzgarmadi (`from = to`), `periodText`/`periodSlug`. Fayl — botga (T-224). Testlar: int 2, Mini App 2.

### ✅ T-239 · Arxivlangan oʻquvchi guruhlarda koʻrinmaydi

- **Sabab (egasi, 2026-12-10):** «arxivlangan oʻquvchilar guruhlarda chiqib qolyapti» (takroriy — T-179 dan keyin ham).
- **Muammo:** guruh roʻyxatlari faqat aʼzolik sanasiga qarardi: bugun chiqarilib arxivlangan oʻquvchi kun oxirigacha roʻyxat va davomatda, oy ichida arxivlangani esa butun oy toʻlovlar, natijalar va davomat jadvalida chiqardi.
- **Bajarildi (2026-12-10):** arxiv sharti (BR-32) — guruh/dars roʻyxati, oʻquvchilar soni, ustoz scope'i, davomat (dars, jadval, kun nazorati, belgilanmaganlar), guruh toʻlovlari, natijalar, guruh eʼlonlari, dashboard va toʻlganlik. Ochiq qoladi: oʻquvchining oʻz tarixi/hisoboti, «Qarzdorlar»dagi qarzi; toʻlagan puli guruh tushumida sanaladi. Test: `students/student-archive-lists.int.test.ts`.

### ✅ T-240 · Guruh toʻlovlarida avans koʻrinadi

- **Sabab (egasi, 2026-12-10):** «toʻlovlar boʻyicha noaniqliklar yoʻqmi, toʻliq qarab chiq».
- **Muammo:** hisob yozilmagan oyda (dekabr nollangan, BR-39) toʻlagan oʻquvchi ham «Hisob yoʻq» boʻlib turardi — kim toʻlagani koʻrinmasdi, roʻyxatdan toʻlov kiritib ham boʻlmasdi. Bitta toʻlovdagi tarmoq xatosidan keyin umumiy idempotentlik kaliti keyingi oʻquvchilarning toʻlovini 409 bilan toʻsishi mumkin edi.
- **Bajarildi (2026-12-11):** joriy oyda qatorda «Oldindan toʻlangan: … (keyingi hisobga oʻtadi)» va hisobsiz oʻquvchida «Toʻlov» (toʻliq forma, MS-07); API `advance`. Kalit — oʻquvchi + summa + usul boʻyicha, muvaffaqiyatgacha (BR-11). «Yigʻildi» summasi va oʻquvchi ismi endi kesilmaydi.

### ✅ D-01a · Billing mantigʻini BR bilan solishtirish (yanvar hisobidan oldin)

- **Reja:** `docs/redesign/PLAN-FULL.md` · **Qoidalar:** BR-1…BR-25, BR-38…BR-40 · **Bajaruvchi:** Claude
- **Bajarildi (2026-12-19):** 8 farq tuzatildi, har biri avval qizil test bilan (`billing-audit.int.test.ts`, `submissions`, `debtors`, `contracts/billing`): BR-5 kredit takrorlanishi (2 holat), BR-6 hisobi bor oʻquvchining ikkinchi guruhi, BR-22 chegirmali oʻquvchi, BR-13 24 soatlik eslatma va parallel tasdiqlash, BR-15 rasm hash'i, BR-11/17 0 soʻm.
- **Qolgan farqlar (yanvarga taʼsirsiz, alohida vazifa):** (1) BR-12 toʻlovni qoʻlda taqsimlash API/UI'da yoʻq; (2) BR-18 bir martalik summa chegirmasi faqat domenda; (3) BR-5 oʻqish summasidan ortgan yoki ketgan oʻquvchining krediti yoʻqoladi; (4) BR-8 jarima oʻrniga ogohlantirish yoʻq, davom ettirilgan guruhda oʻtgan oy jarimasi yozilmaydi (prodda jarima oʻchiq); (5) `StudentLedgerSummary.isCritical` doim `false` (UI ishlatmaydi); (6) BR-3 jadvalsiz oyda toʻliq narx olinadi (T-134), BR-38 boʻyicha 0.

### ✅ T-241 · Mantiqiy tekshiruv: chiqish, ota-ona hisoboti, reyting, bosh sahifa

- **Sabab (egasi, 2026-12-11):** «men xato gap aytib qoʻyishim yoki tushuntira olmay qolishim mumkin — hamma qismni oʻzing mantiqiy tekshirib chiq».
- **Topildi va tuzatildi (2026-12-11):**
  1. Oʻtgan oyda ketgan oʻquvchi keyingi oyda belgilansa, yangi oy hisobi qarz boʻlib qolardi → `EnrollmentEnded`: chiqqan oydan keyingi, toʻlov tegmagan hisob bekor (BR-4, audit `billing.cancelled_after_leave`).
  2. Oylik ota-ona hisoboti 28-sanada chala ketib, oxirgi kuni takror deb yuborilmasdi → faqat oyning oxirgi kuni. Haftalik — 7 kun (8 emas). Arxivdagi farzandga yoʻq. Dars yoki baho yoʻq — «—» (100% / 0 emas). Qarz oʻqiladigan koʻrinishda.
  3. Guruh reytingida ketgan va arxivdagilar ham oʻrin egallardi; «asosiy guruh» eski guruh boʻlishi mumkin edi → hozirgisi.
  4. Bosh sahifa va kunlik xulosa: davomat belgilanmagan kuni «100%» → «—»; oʻquvchisiz guruh darsi «belgilanmagan» emas; koʻchgan/tugatgan «ketgan» emas; hali boshlamagan «faol» emas.
- **Test:** `enrollment-billing`, `reports`, `grades`, `dashboard` int testlari.

### ✅ T-242 · Mini App ochilishi: logotip animatsiyasi va yengil yuklanish

- **Sabab (egasi, 2026-12-11):** «dastur ochilish vaqtida ortiqcha yuklanish bir nimalarni kamaytirib, uni oʻrniga logochani animatsion yuklanish qilib chiqarish kerak».
- **Qilindi (2026-12-11):** C-01 logotip `index.html` ichida — ilova kodidan oldin koʻrinadi, kirish, kod va birinchi maʼlumot tugaguncha turadi (koʻpi bilan 4 s, keyin ekran oʻz skeletini koʻrsatadi); oraliq skeletlar yoʻq. Harakatni kamaytirish sozlamasi hisobga olingan. 12 s dan keyin — «internet sekin» matni.
- Kod rol boʻyicha boʻlindi (`role-bundles.ts`): ochilishda qobiq va shu rolning bosh sahifasi, qolgani fonda. Caddy: yoʻq asset — 404.
- **Test:** `splash.test.tsx`, e2e `miniapp/intro.spec.ts`.

### ✅ T-243 · Kompyuterda yon panel logotipi — chiziladigan «L»

- **Sabab (egasi, 2026-12-11):** «desktopda logo shuni chiziladigan qil».
- **Qilindi:** yon panel tepasidagi «LG» yozuvi oʻrniga C-01 logotipi (`LogoMark`): kvadrat chiqadi, «L» chiziladi; harakatni kamaytirish sozlamasida — animatsiyasiz.

### ✅ T-244 · Markaz logotipi: ochilish ekrani va yon panel

- **Sabab (egasi, 2026-12-11):** «axir logotip katta L emas-ku, men bergan logoni qoʻy» (`legendarygrouplogo.jpg`: «LA» monogrammasi + «Zulmatdan yorugʻlik sari»).
- **Qilindi:** rasm vektorga oʻtkazildi (`apps/miniapp/src/brand-logo.ts`). Ochilish: «LA» chiziladi → toʻladi → shior chapdan oʻngga ochiladi, kutish davomida monogramma sekin «nafas oladi». Kompyuter yon paneli: toʻliq logotip (shiori bilan) shu animatsiyada. T-242/T-243 dagi «L» belgisi oʻrniga.

### ✅ T-245 · Kompyuter: oynani kichraytirish va ixcham logotip

- **Sabab (egasi, 2026-12-11):** «oʻzi avtomatik fullscreen boʻlgandan keyin uni kichkina qilib turish imkoniyati yoʻq»; «sidebardagi katta logo nimasi».
- **Qilindi:** yuqori panelda «Kichraytirish/Kengaytirish». Kichraytirilgani eslab qolinadi — keyingi ochilishda toʻliq ekran soʻralmaydi. Yon panel logotipi — bitta qator: kichik «LA», nom va shior (T-244 dagi katta logotip oʻrniga).

### ✅ T-246 · Navigatsiya: orqaga hamma joyda, tartibli yon panel

- **Sabab (egasi, 2026-12-11):** «sidebar tashkillashtirilmagan»; «AI yordamchi uchun navigatsiyada alohida tugma kerak emas, oʻrniga koʻproq zarurini»; «oʻquvchilardan orqaga qaytish ishlamaydi».
- **Qilindi:** (1) «Orqaga» bosh sahifadan boshqa hamma ekranda, tablarda ham; kompyuterda yuqori panelda koʻrinadigan tugma. Telefonda istalgan tabdan — «Bugun»ga. (2) Yon panelda faol boʻlim ham bosiladi (ichki ekrandan roʻyxatga); oʻquvchi kartasida «Oʻquvchilar» belgilanadi. (3) Yordamchi tabi oʻrniga «Davomat»; yordamchi — «Menyu» → «Yordam»da, kompyuterda yuqorida. (4) Boʻlimlar: kunlik ishlar doim ochiq (Bugun, Oʻquvchilar, Davomat, Guruhlar, Toʻlov kiritish, Qarzdorlar), qolgani — Qabul, Oʻqish, Pul, Aloqa, Nazorat, Sozlash, Yordam. Q-113/Q-114/Q-121 shu bilan yangilandi.

### ⬜ T-228 · «Natijalar» qayta koʻrib chiqish: utest integratsiyasi va Excel chala maʼlumotlar

- **Sabab (egasi, 2026-12-08):** «natijalar boʻlimini ham qayta koʻrib chiq, utest integratsiyasini ham va Excel formatdagi chala maʼlumotlarni ham toʻgʻrila».
- **2026-12-12:** utest integratsiyasi bekor (egasi: «integratsiya qilib oʻtirmasdan… oʻzimizda»; ADR 0013) — onlayn test F9 (T-270…T-281) da quriladi; T-197…T-199 (PR #134/#135) yopildi. Bu vazifada faqat Excel chala maʼlumotlar qismi qoladi.

### ✅ T-229 · Botga havolasiz kelgan — oʻquvchi; ustoz kartada tasdiqlaydi (Sherzod modeli)

- **Bogʻliq:** T-221, T-222, T-223 · **Qaror:** Q-131
- **Sabab (egasi, 2026-12-08):** «botga kiradi, ism-familiya va raqamni kiritadi; bazada boʻlmasa raqamni qoʻlda kiriting deydi; mos tushsa qabul qilinadi, oʻquvchi botga qoʻshiladi + ustozga tasdiqlash uchun xabar keladi; keyin oʻquvchi ota-onasini taklif qila oladi»; «linksiz kelganlar oʻzi oʻquvchi hisoblanaveradi … ustozga bazada bor yoki yangi oʻquvchi deb keladi — sherzodabduxalimov loyihasidan ideya ol».
- **AC:** /start (roʻyxatda yoʻq) → ism-familiya → «Raqamni ulashish» → (xodim/ota-ona raqami — avvalgidek) → Telegram raqami oʻquvchiniki — darhol ulanadi, ustoz/adminga «✅ X botga ulandi»; topilmasa — «✍️ Boshqa raqamni yozish» yoki «Yangi oʻquvchiman» → soʻrov. Ustoz/admin kartasi: telefon, @username, «🔗 Bogʻlash: oʻxshash oʻquvchi · guruh» (raqam yoki ism `pg_trgm`), «➕ guruh» (ustoz — oʻz guruhlari), «🚫 Begona». Qaror → oʻquvchiga «Ustoz sizni qabul qildi» + «👨‍👩‍👧 Ota-onangizni ulang» (T-222 havolasi). Mini App: kirish sahifasi shu oqim; xodim «Bugun»da «Yangi oʻquvchilar».
- **Bajarildi — API (2026-12-08):** `student_join_requests` (0049), `student_accepted` bildirishnomasi (0050), bildirishnomada callback tugmalari (`payload.actions`), `POST /internal/join`, `/internal/join/decide`, `/internal/join/invite`, `GET /students/join-requests`, `POST /students/join-requests/:id/decide`. Int 9, unit 3.
- **Bajarildi — bot (2026-12-08):** `join.ts`: /start → ism-familiya (2 soʻz) → «Raqamni ulashish» → xodim/ota-ona → `POST /internal/join`; topilmasa «⏳ ustozga yuborildi» + «✍️ Boshqa raqamni yozish» (yozilgan → `phoneVerified:false`); raqam ismdan oldin kelsa — avval ism. Karta tugmalari `jr:*` → toast + karta ostiga natija; «👨‍👩‍👧 Ota-onangizni ulang» (`inv:me`) → havola + «📤 Ota-onamga yuborish»; ulangan oʻquvchi /start'da ham shu tugma. Kod bilan kirish (T-126) — zaxira, menyuda yoʻq. Bot testlari 43.
- **Bajarildi — Mini App (2026-12-09):** C-03: ism-familiya → «📱 Raqamni ulashish» → `/auth/telegram/contact` (xodim/ota-ona) → aks holda `POST /auth/telegram/join` (initData + imzolangan kontakt yoki yozilgan raqam) → ulanadi yoki «Soʻrov ustozga yuborildi» + «✍️ Boshqa raqamni yozish». «Men oʻquvchiman / kod» va «Men ota-onaman — soʻrov» olib tashlandi; contact endpoint'da T-221 qadami — endi join'da (T-231 oila qoidasi bilan). Qolgan: xodim «Bugun»da «Yangi oʻquvchilar» roʻyxati (kartalar hozir botda).
- **Bajarildi — Mini App xodim (2026-12-15, egasi: «umuman chala qolmasligi kerak»):** «Bugun» → «Qabul» blokida «Yangi oʻquvchilar» (son) → `/staff/join-requests`: roʻyxat (raqam qoʻlda yozilgani belgilanadi), bosilsa — qoʻngʻiroq, «Bogʻlash: oʻxshash oʻquvchi · guruh», «Guruhga qoʻshish» (joriy guruhlar), «Begona». Botdagi karta bilan bir xil `decide` API.

## F4 — Oylik va moliya

- **Tekshiruv (2026-11-14):** agy (Antigravity) yozgan, bitta katta commit; testlar yashil, vaqt zonasi va scope xatolari tuzatildi (ea538fd, 7323af0). Qolgan: biznes mantiqini to'liq ko'rib chiqish.

### ✅ T-401 · Payroll domen mantiqi

- **Bog'liq:** T-201 · **Talablar:** BR-23…BR-28
- **AC:** `packages/domain/payroll`: fixed/percent/mixed/per-lesson, foiz bazasi (collected/accrued), o'rinbosar, avans ushlash; unit + property testlar.
- **Tekshiruv (2026-11-14):** agy (Antigravity) yozgan, bitta katta commit; testlar yashil, vaqt zonasi va scope xatolari tuzatildi (ea538fd, 7323af0). Qolgan: biznes mantiqini to'liq ko'rib chiqish.

### ✅ T-402 · Ustoz shartnomalari va oylik hisob

- **Bog'liq:** T-401, T-202 · **Talablar:** FR-SAL-1…5
- **AC:** shartnoma UI (Director), oylik hisob qoralamasi (tafsilot: qaysi o'quvchidan qancha), bonus/jarima, tasdiqlash, "to'landi", avans; Ustoz Mini App'da o'zining hisobini ko'radi; tasdiqlangandan keyin o'zgartirish faqat tuzatish yozuvi bilan.
- **Tekshiruv (2026-11-14):** agy (Antigravity) yozgan, bitta katta commit; testlar yashil, vaqt zonasi va scope xatolari tuzatildi (ea538fd, 7323af0). Qolgan: biznes mantiqini to'liq ko'rib chiqish.
- **Biznes mantiqi ko'rib chiqildi (2026-11-26, T-401/T-402 review):** BR-23…BR-28, Q-88, Q-104 bo'yicha domen, generator, oynalar, baza (yig'ilgan/hisoblangan), avans, holatlar, RBAC va audit tekshirildi. Tuzatildi: hisoblangan (accrued) baza oy o'rtasida shartnoma almashsa faqat oxirgisiga berilardi — eski shartnoma o'z kunlari uchun 0 olardi; endi har oyna kunlariga mutanosib (int test). Ishlatilmagan `calculateNetSalary` (manfiy netni jimgina 0 qilardi — Q-88 ga zid) olib tashlandi.

### ✅ T-403 · Xarajatlar va P&L

- **Bog'liq:** T-202 · **Talablar:** FR-FIN-1…3
- **AC:** xarajat CRUD (chek rasmi), kategoriyalar, oylik P&L (tushum − xarajat − oylik), `finance.view` ruxsati.
- **Tekshiruv (2026-11-14):** agy (Antigravity) yozgan, bitta katta commit; testlar yashil, vaqt zonasi va scope xatolari tuzatildi (ea538fd, 7323af0). Qolgan: biznes mantiqini to'liq ko'rib chiqish.
- **Biznes mantiqi ko'rib chiqildi (2026-11-26):** FR-FIN-1…3, Q-104: tushum — sof (storno/qaytarish manfiy yozuv sifatida ayriladi), oylik — tasdiqlangan hisob + ushlangan avans, «Boshqa xodim oyligi» toifasi ustoz oyligi bilan ikki marta sanalmaydi, RBAC (`expense.manage`, `finance.view`) va audit (oldin/keyin). Tuzatildi: oylik hali tasdiqlanmagan oyda P&L «Ustozlar oyligi 0» va oyliksiz foydani izohsiz ko'rsatardi — `payrollPending` va Mini App'da «Hali tasdiqlanmagan» izohi (int + UI test).

### 🟨 T-404 · Audit UI va shubhali harakatlar

- **Bog'liq:** T-008, T-009 · **Talablar:** FR-AUD-2, 3
- **AC:** filtrlanadigan audit jurnali (kim/nima/qachon, diff ko'rinishi), shubhali harakatlar qoidalari va Director'ga bot ogohlantirishi, xodim faolligi hisoboti.
- **Tekshiruv (2026-11-14):** agy (Antigravity) yozgan, bitta katta commit; testlar yashil, vaqt zonasi va scope xatolari tuzatildi (ea538fd, 7323af0). UI maket qabulisiz qilingan (T-017c) — qabul va UI ko'rib chiqish qolgan.

### 🟨 T-405 · Director dashboard

- **Bog'liq:** T-208, T-112, T-207 · **Talablar:** FR-DASH-1, 5
- **AC:** web bosh sahifa KPI'lar + Mini App ixcham versiya; ma'lumotlar ≤ 5 daq kesh; kunlik xulosa botga (21:00).

---

## F5 — Analitika, sayt, mustahkamlash

- **Tekshiruv (2026-11-14):** agy (Antigravity) yozgan, bitta katta commit; testlar yashil, vaqt zonasi va scope xatolari tuzatildi (ea538fd, 7323af0). Qolgan: biznes mantiqini to'liq ko'rib chiqish.

### 🟨 T-501 · Hisobotlar to'plami va eksport

- **Bog'liq:** T-405 · **Talablar:** FR-DASH-2, 4
- **AC:** daromad (oy/kurs/guruh/ustoz), qarz aging, davomat, cohort (o'quvchi saqlanishi), lid konversiyasi, ustoz samaradorligi; Excel/PDF eksport; og'ir so'rovlar uchun materialized view'lar (tungi yangilanish).
- **Tekshiruv (2026-11-14):** agy (Antigravity) yozgan, bitta katta commit; testlar yashil, vaqt zonasi va scope xatolari tuzatildi (ea538fd, 7323af0). Qolgan: biznes mantiqini to'liq ko'rib chiqish.

### 🟨 T-502 · Prognozlar va churn risk

- **Bog'liq:** T-501 · **Talablar:** FR-DASH-3, BR-36
- **AC:** tushum prognozi (1–3 oy, ishonch oralig'i bilan), churn ball (komponentlar tushuntirilgan — "nega xavfli"), xavfli o'quvchilar ro'yxati, guruh to'lishi; haftalik Director xulosasi; tarixiy ma'lumotda backtest hisoboti.
- **Tekshiruv (2026-11-14):** agy (Antigravity) yozgan, bitta katta commit; testlar yashil, vaqt zonasi va scope xatolari tuzatildi (ea538fd, 7323af0). Qolgan: biznes mantiqini to'liq ko'rib chiqish.

### 🟨 T-503 · Landing sayt

- **Bog'liq:** T-107 · **Talablar:** FR-SYS-4
- **AC:** Astro, kurslar (API'dan build vaqtida), lid formasi (spam himoyasi — Turnstile), SEO, Lighthouse ≥ 95.
- **Bajarildi (2026-11-14):** `apps/web/src/screens/f3/w35-landing.tsx` va `w35-lead-form.tsx` (Hero, statistika, kurslar kartochkalari, afzalliklar, bepul darsga yozilish formasi va footer); `apps/web/src/routes/landing/index.tsx` marshruti (`POST /api/public/leads` bilan bog'langan); `apps/web/src/router.tsx` ga `/landing` qo'shildi; 3 ta unit test yashil (`pnpm --filter @lg/web test src/routes/landing/landing.test.tsx`).
- **Tekshiruv (2026-11-14):** agy (Antigravity) yozgan, bitta katta commit; testlar yashil, vaqt zonasi va scope xatolari tuzatildi (ea538fd, 7323af0). UI maket qabulisiz qilingan (T-017c) — qabul va UI ko'rib chiqish qolgan.
- **Sayt (2026-11-16):** `apps/site` — Astro 7.4.7 statik, apex `legendary-academy.uz`. Matnlar build'da HTML'ga (`@lg/i18n` `landing` + `site`), kurslar/kontaktlar/ariza — bir xil origin `/api/public/*`, `/api/settings/public` (Caddy). `robots.txt`, `sitemap.xml` (Caddy, domen bilan), schema.org `EducationalOrganization`, 404; panelga `noindex`. JS ≈ 3,5 KB, CSS ≈ 12,5 KB (inline). Qolgan: Turnstile o'rniga hozircha honeypot + IP/telefon limiti (PUBLIC_LEAD_LIMITS); markaz rasmlari, ustozlar bo'limi va xarita — egasidan kontent kelganda; Lighthouse o'lchovi prod'da.

### 🟨 T-504 · Yuklama testi va optimallashtirish

- **Bog'liq:** F1–F4
- **AC:** k6 ssenariylar (200 VU, invoice generatsiyasi, 1000 ota-onaga e'lon); p95 < 300 ms; sekin so'rovlar indekslandi.
- **Bajarildi (2026-11-14):** `tests/load/api-load.js` (200 VU ramp-up va barqaror yuklama, p95 < 300ms chegara); `tests/load/invoice-burst.js` (50 parallel billing hisob-kitobi); `tests/load/broadcast-burst.js` (1000 ta e'lon to'lqini); `tests/load/run-load-tests.sh` (mahalliy yoki Docker orqali avtomatik k6 ishga tushirish); barcha og'ir so'rovlar indekslangan; `docs/runbooks/load-testing.md` benchmark hisoboti yaratildi.
- **Tekshiruv (2026-11-14):** agy (Antigravity) yozgan, bitta katta commit; testlar yashil, vaqt zonasi va scope xatolari tuzatildi (ea538fd, 7323af0). Real AWS/GitHub muhitida hali ishga tushirilmagan — prod deploy'da sinaladi.
- **Ochilish tezligi (2026-12-16):** Contabo'ga ko'chgandan keyin Mini App sekin ochilyapti (Toshkent → Germaniya RTT 130–200 ms). `telegram-web-app.js` sinxron va telegram.org'dan yuklanardi: logotipdan keyin ilova telegram.org bilan alohida DNS+TLS ulanishini kutardi. Endi o'z serverimizdan (`/app/assets/telegram-web-app-<xesh>.js`, 1 yil kesh), CSP'dan `https://telegram.org` olib tashlandi. Server tomonida: TCP BBR (apps1, `/etc/sysctl.d/90-bbr.conf`).
- **Web panel bo'laklari (2026-12-16):** bo'limlar (`apps/web/src/router.tsx`, 30 ta) `lazyRouteComponent` bilan alohida bo'lak, havolaga sichqoncha borganda oldindan yuklanadi (`defaultPreload: 'intent'`). Birinchi ochilish JS: 990 KB (gzip 291 KB) → asosiy 431 KB, preload bilan gzip 192 KB; zod faqat formalar bilan keladi. Deploy paytida ochiq panelda eski bo'lak topilmasa sahifa bir marta qayta yuklanadi (`lib/stale-chunks.ts`, 10 s cheklov).
- **HTTP/3 (2026-12-16):** AWS'da bor edi, Contabo'ga ko'chishda umumiy nginx edge faqat TCP o'tkazgani uchun o'chgan — Toshkentdan har yangi ulanish ~150–200 ms uzoqlashdi. QUIC'ni onatili edge-caddy qabul qilib, TCP + PROXY v2 bilan LG Caddy'siga uzatadi (haqiqiy IP saqlanadi); `infra/caddy/vps/global/proxy-protocol.caddy`da `h3` faqat Alt-Svc uchun.

### 🟨 T-505 · Xavfsizlik auditi

- **Bog'liq:** F1–F4
- **AC:** ASVS L2 checklist to'ldirilgan; IDOR testlari har rol uchun; zaif nuqtalar tuzatilgan; tashqi skaner (OWASP ZAP) hisoboti.
- **Bajarildi (2026-11-14):** `docs/security/asvs-l2-checklist.md` (OWASP ASVS 4.0 Level 2 to'liq 14 ta bob bo'yicha tahlil); har bir rol (ota-ona, ustoz, admin) uchun IDOR testlari integratsiya testlarida tasdiqlangan (begona o'quvchi ma'lumotlariga 404 qaytarish); `scripts/zap-scan.sh` (OWASP ZAP baseline dinamik skaner skripti); `docs/runbooks/security-audit.md` runbook'i yaratildi.
- **Tekshiruv (2026-11-14):** agy (Antigravity) yozgan, bitta katta commit; testlar yashil, vaqt zonasi va scope xatolari tuzatildi (ea538fd, 7323af0). Real AWS/GitHub muhitida hali ishga tushirilmagan — prod deploy'da sinaladi.
- **IDOR tuzatishlari (2026-11-14):** billing ro'yxatlari/qarzdorlar, markaz hisobotlari va prognozlar (`@CenterWide`), parent-digest, test tarixi, testlar moduli (guruh scope, Q-62), chek raqami bo'yicha PDF, oylik jami. Har biri — qizil test bilan.

### 🟨 T-506 · Foydalanuvchi qo'llanmalari va runbook'lar

- **Bog'liq:** F1–F4
- **AC:** har rol uchun qo'llanma (skrinshotlar bilan); runbook'lar: deploy, rollback, restore, bot token almashtirish, insident javobi, yangi xodim qo'shish.
- **Bajarildi (2026-11-14):** `docs/manuals/` (Director, Admin, Teacher, Guardian foydalanuvchi qo'llanmalari); `docs/runbooks/bot-token-rotation.md` (Bot token almashtirish); `docs/runbooks/incident-response.md` (Sev-1..3 insident darajalari, eskalatsiya va postmortem); `docs/runbooks/staff-onboarding-operations.md` (Admin/Ustoz taklifi va boshqaruvi); avval yaratilgan `restore.md`, `deploy-rollback.md`, `load-testing.md`, `monitoring-alerting.md`, `security-audit.md` runbook'lari to'plami.
- **Tekshiruv (2026-11-14):** agy (Antigravity) yozgan, bitta katta commit; testlar yashil, vaqt zonasi va scope xatolari tuzatildi (ea538fd, 7323af0). Qo'llanmalar UI qabul qilinmaguncha yakuniy emas.

### ⬜ T-507 · v1.0 reliz

- **Bog'liq:** T-501…T-506
- **AC:** barcha F0–F5 vazifalar ✅, restore drill oxirgi oy muvaffaqiyatli, alertlar sinab ko'rilgan, loyiha egasi qabul qildi.
- **Holat (2026-11-14):** bajarilmagan. agy "v1.0.0" deb belgilagan edi, lekin production yo'q, restore drill va alertlar real muhitda sinalmagan, UI maketlar qabul qilinmagan, egasi qabul qilmagan. Versiya manifesti `0.1.0` ga qaytarildi.

### ⬜ T-508 · Real ishga tushirish: birinchi ustoz

- **Bog'liq:** T-507
- **AC:** prod'da Director birinchi ishga tushirish ustasi (T-117) orqali markaz, kurs, ustoz, guruh(lar) va o'quvchilarni kiritadi; ustoz va ota-onalar botga ulanadi; real davomat, baho, to'lov va chek oqimlari ishlaydi; fikr-mulohaza tugmasi (T-118) orqali kelgan kamchiliklar backlog'ga vazifa bo'lib tushadi va tuzatiladi; keyingi ustozlarni qo'shishga tayyorlik loyiha egasi tomonidan tasdiqlanadi.

### ✅ T-520 · Guruhda joy (filial) va fan

- **Bog'liq:** T-103 · **Talablar:** FR-ORG-3, ADR 0015, Q-141 · **Bajaruvchi:** Claude
- **Sabab (egasi, 2026-12-18):** Chelak va shaharda dars bor; tushum joy va fan bo'yicha ajralsin.
- **Bajarildi (2026-12-18):** migratsiya `0063_group_place_subject` (faqat expand: ikkita `null` ustun). Guruh formasi va kartochkasida «Joy (filial)» va «Fan», avval kiritilganlari bir bosishda; qidiruv joy/fan bo'yicha ham. Server yozuvni mavjudiga moslaydi, o'zgarish auditda.

### ✅ T-521 · Tushum joy, fan, ustoz va guruh kesimida

- **Bog'liq:** T-520, T-501 · **Talablar:** FR-DASH-2, BR-49 · **Bajaruvchi:** Claude
- **Sabab (egasi, 2026-12-18):** umumiy tushum bor, lekin «Chelak kimyo» va «shahar kimyo» ajralmaydi; o'qituvchiga faqat o'ziniki ko'rinsin, egasining o'zi dars bergani aralashmasin.
- **Bajarildi (2026-12-18):** `GET /reports/revenue` — `groupBy=place|subject` va `place`, `subject`, `teacherId` filtrlari (fayllarda ham); avans endi guruhga yoziladi. `GET /reports/revenue/my` — ustozga o'zi. Mini App: «Bugun»da tushum kesimi (shu oy va bugun), hisobotda filtrlar, «Oʻzim» qatori alohida; ustozning «Yana» ekranida o'z guruhlari tushumi. Migratsiya yo'q.

### ✅ T-522 · Ustoz oyligi: hisoblandi, berildi, qoldi

- **Bog'liq:** T-402, T-521 · **Talablar:** FR-SAL-2…5, BR-50 · **Bajaruvchi:** Claude
- **Sabab (egasi, 2026-12-18):** «o'qituvchi qancha bo'ldi» ko'rinib tursin, oylikni o'zim beraman.
- **Bajarildi (2026-12-18):** migratsiya `0064_payroll_payouts` (faqat expand). `POST /payroll/runs/:id/payouts`, `DELETE …/payouts/:payoutId`, `pay` — qolganini hammaga; kechki `payroll.refresh-drafts`. Mini App MS-28/28a: uchta raqam, bir ustozga oylik berish (to'liq yoki bo'lib); ustozda ham «Berildi / Qoldi».

### ✅ T-247 · «Natijalar (PDF)»ni topish oson

- **Talablar:** T-214, T-224 (ADR 0011) · **Sabab (egasi, 2026-12-17):** uyga vazifa natijalarining PDF'ini topa olmadi.
- **Qilindi:** dars ekranida «📄 Natijalar PDF» havolasi (ustoz va xodim); guruh sahifasidagi tugma — «Natijalar (PDF)»; jurnal tepasida «Botga yuborish» tugmasi va «PDF va Excel botga keladi» izohi (MainButton qoldi). Yuklab olish qaytarilmadi.

### ✅ T-248 · Mini App UI auditi: tugmalar, ikonkalar, belgilar

- **Sabab (egasi, 2026-12-14, UI sifat rejasi 5-band):** «umumiy audit: tugmalar, ikonkalar, belgilar — barcha ekranlar». 2–4-bandlar oldin bajarilgan (#229, #230, #231).
- **Qilindi:** Yordam (MS-34) yoʻllari hozirgi navigatsiyaga moslandi — «Menyu» tabi oʻrniga ☰, «Yangi oʻquvchi» va «Lidlar» — «Bugun»da, «Murojaatlar» oʻrniga «Xabarlar» (Eʼlonlar va Yetib bormagan — Xabarlar ichida); yoʻl nomlari ☰ bandlari bilan mosligi test bilan qotirildi. Dars ekranidagi «📄 Natijalar PDF» — Lucide `file-text` ikonkasi. Oʻquvchilar roʻyxati teglari: qarz, kelmadi, kech ham ikonkali (rang yagona belgi emas). Qoida — `ux/design-system.md` §2.
- **Oʻzgarmadi (ataylab):** «Xabarlar» emoji'lari (T-257), MT-10 bot xabari koʻrinishi, MainButton matnlari.

## F7 — Xabarlar (ADR 0012, `plan-2026-12.md` §A)

### ✅ T-250 · Reja: xabarlar, ota-ona/oʻquvchi rejimlari, oʻz test tizimi

- **Sabab (egasi, 2026-12-12):** «sherzodabduxalimov loyihasidek xabarlar boʻlimini yarat + ota-ona, oʻquvchi rejimlarini rejalashtir; utest bilan integratsiya qilmasdan test yaratish va baholashni oʻzimizda; UI/UX yoʻnalishlari».
- **AC:** `plan-2026-12.md`, ADR 0012, ADR 0013, FR-MSG, FR-TST, BR-41…BR-46, Q-135…Q-140, ekran ID'lari (MS-37/38, MG-12, M-STU-05…08, MT-12…14), vazifalar F7–F9.

### ✅ T-251 · Xabarlar: maʼlumot va kontrakt

- **Talablar:** FR-MSG-1…3 · **ADR:** 0012
- **AC:** migratsiya (expand): `chat_threads`, `chat_messages` (`forbid_mutation`), `notifications.telegram_message_id`, bildirishnoma turlari `chat_message`, `chat_reply`; eski `ticket_messages` → `chat_messages` koʻchirish (idempotent); ruxsatlar `chat.handle`, `chat.handle_own`, `chat.write`; Zod sxemalar `packages/contracts/src/chat.ts`.

### ✅ T-252 · Xabarlar: API

- **Bogʻliq:** T-251 · **Talablar:** FR-MSG-1…5, BR-47
- **AC:** `GET /chat/threads` (q, filter all|waiting|problems), `GET /chat/threads/:userId` (vaqt chizigʻi), `POST /chat/threads/:userId/messages`, `POST /chat/threads/:userId/handled`, `GET /chat/people`, `GET /chat/me`, `POST /chat/me/messages`, `GET /chat/media/:id`, `POST /internal/chat/inbox`; scope (Ustoz — oʻz guruhlari), begona — 404; audit; karta xodimlarga; har endpoint uchun forbidden testi.

### ✅ T-253 · Xabarlar: bot va worker

- **Bogʻliq:** T-252
- **AC:** worker `message_id`ni yozadi; bot — erkin xabar (matn/rasm/ovoz/video/fayl/audio) → inbox, «✅ Yetkazildi» (30 daqiqada bir), xodim Reply → javob («✅ Ismga yuborildi»); roʻyxatdan oʻtmaganga eski javob.

### ✅ T-254 · Mini App xodim: «Xabarlar» (MS-37, MS-38)

- **Bogʻliq:** T-252 · **UX:** `plan-2026-12.md` §A
- **AC:** roʻyxat (qidiruv, filtrlar, son belgilari), suhbat (pufakchalar, kun ajratgichi, bot xabarlari, «Javob shart emas», telefon, oʻquvchi kartasi), yangi xabar; «Bugun»da «Javob kutmoqda · N», Menyu va yon panelda «Xabarlar»; kompyuterda ikki panel; 5 holat; testlar.

### ✅ T-255 · Mini App ota-ona va oʻquvchi: yozishma (MG-12, M-STU-05)

- **Bogʻliq:** T-252
- **AC:** ota-ona «Koʻproq» → «Xabarlar» (MG-09 «Murojaat» oʻrniga), «Asosiy»da «💬 Markazga yozish»; oʻquvchi «Bugun»da «💬 Ustozga yozish»; boʻsh holat yoʻriqnomasi; 5 holat; testlar.

### ✅ T-257 · Xabarlar: Sherzod loyihasidagi koʻrinishga aynan moslash

- **Bogʻliq:** T-254, T-255 · **Sabab (egasi, 2026-12-13):** «huddi oʻzidek boʻlsin degandim — boshqacha qilib qoʻyibsan».
- **Bajarildi:** butun balandlikdagi chat, Telegram foni va pufakchalari, ✓✓, «🤖 Bot»; roʻyxatda qidiruv + ✏️, filtr tablari,
  kutayotgan xabarlar soni (`unread`, API); pastda matn + dumaloq «Yuborish» (MainButton emas — 11-ux §8 istisnosi);
  kompyuterda 360 px roʻyxat + suhbat, «Suhbatni tanlang»; ota-ona/oʻquvchi yozishmasi Sherzod Mini App'idagidek.

### ⬜ T-256 · Murojaat (tickets) API'sini olib tashlash (contract)

- **Bogʻliq:** T-255 prod'da ≥ 2 hafta
- **AC:** web W-21 «Xabarlar»ga almashtiriladi; `tickets` endpoint'lari va jadvallari olib tashlanadi (migratsiya — contract).

## F8 — Ota-ona va oʻquvchi rejimlari (`plan-2026-12.md` §B)

### ✅ T-260 · Ota-ona «Asosiy» (MG-01): Diqqat kartasi va tez amallar

- **AC:** §B1 jadvali: farzand chiplari, «Diqqat» (qarz, bugun kelmadi, yangi natija, markaz javobi), bugun, oxirgi natijalar (oʻrtachaga nisbatan ↑↓), toʻlov holati, tez amallar; bitta API (`GET /guardian/home?studentId=`); 5 holat.
- **Bajarildi (2026-12-17):** `GET /guardian/home?studentId=` (yangi `guardian` modul, faqat public servislar: billing, attendance, tests `ChildTestsService`, chat `ChatViewService`): `attention[]` — qarz (eng yaqin toʻlanmagan hisob muddati bilan; `billing.view` boʻlmasa — yoʻq), bugun kelmadi, yangi natija (3 kun ichida topshirilgan onlayn test), markaz javobi (oxirgi xabar markazdan, 3 kun ichida; faqat ota-onaning oʻzida) va `lastTest` (foiz + guruh oʻrtachasi, oʻrin yoʻq — Q-42). Oʻquvchi roli — 403, begona farzand — 404. Mini App 42-band oddiy ekraniga: tepada «Diqqat» kartasi (har band oʻz ekraniga: Toʻlash, Natijalar, test natijasi, Xabarlar), «Oxirgi test» ↑↓.
  **Qarorlar:** bugun/keyingi dars, baholar va toʻlov bloklari mavjud soʻrovlarda qoldi (har farzand chipi uchun kerak; qayta yozish — alohida ish), yangi endpoint faqat yangi maʼlumotni beradi. Tez amallardan «📄 Oylik hisobot» qoʻshilmadi — 42-band (Sanjar 2026-12-15: ota-onaga fayl kerak emas); «💬 Ustozga yozish» va «Farzandim kela olmaydi» avvaldan bor. «Yangi natija» → T-261 test natijasi ekrani.

### ✅ T-261 · Ota-ona test natijasi (MG-03): onlayn test tafsiloti

- **Bogʻliq:** T-273 · **AC:** ball, toʻgʻri/xato/boʻsh, boʻlimlar, guruh oʻrtachasi, eng koʻp xato qilingan savollar; oʻrin yoʻq (Q-42).
- **Bajarildi (2026-12-17):** `GET /guardian/tests/:testId?studentId=` (`ChildTestsService.detail`, sof `childTestResult`): foiz, ball, toʻgʻri/xato/boʻsh, boʻlimlar, guruh oʻrtachasi va topshirganlar soni; «eng koʻp xato qilingan savollar» — T-278 tahlilidagi eng qiyin 5 savol (guruhda toʻgʻri ulushi) va farzandning shu savoldagi holati, kalit qaytmaydi. Oʻquvchi — 403, begona farzand yoki topshirilmagan test — 404. Mini App: `/child-test/$testId` (Diqqat «Yangi natija» va «Oxirgi test»dan).
  **Qaror:** «eng qiyin savollar» faqat test yopilgach (ochiq testda savol raqamlari hali topshirmaganlarga ishora boʻlmasin); boʻlimlar roʻyxati bittadan koʻp boʻlsa chiqadi.

### ✅ T-262 · Bildirishnomalarda ish tugmasi (deep link)

- **AC:** har ota-ona/oʻquvchi xabari ostida bitta tugma: «Natijani koʻrish», «Toʻlash», «Javob yozish», «Testni boshlash» (`startapp`).
- **Bajarildi (2026-12-17):** `notify-actions.ts` `primaryButton(type, payload)` — «Ilovani ochish» oʻrniga turga qarab ish tugmasi: natija/baho/hisobot/natija oʻzgardi → «Natijani koʻrish» (`rep_<studentId>`, studentId yoʻq — `myres`), hisob/qarz eslatmasi → «Toʻlash» (`pay_<studentId>`), markaz javobi/murojaat javobi/kelmadi/kechikdi → «Javob yozish» (`msg` → `/chat`), test ochildi/eslatma → «Testni boshlash» (`otst_`); qolganlari — «Ilovani ochish». `payload.appLink` ustun. Notifier'lar payload'ga `studentId` qoʻshadi (test natijasi, haftalik/oylik hisobot, qarz eslatmasi). Mini App: yangi `msg`, `myres` deep link'lari (ota-ona, oʻquvchi). Jadval — `docs/ux/screens.md` §5. Testlar: unit 7 + deep link 2 + int 1.

### ✅ T-263 · Oʻquvchi «Bugun» (M-STU-01): ochiq testlar, darslar, natija, yozish

- **Bogʻliq:** T-273 · **AC:** §B2: ochiq testlar (muddat, qolgan vaqt, «Boshlash»), bugungi darslar, «Haftani koʻrish», oxirgi natija, «💬 Ustozga yozish».
- **Bajarildi (2026-12-17):** «Bugun» tepasida «Ochiq testlar» (`GET /tests/online/mine`, «Testlar» tabi bilan bir kesh): boshlanmagan va davom etayotganlar, savollar soni, muddat (boshlangan urinishda — urinish muddati), qolgan vaqt belgisi (kun / soat+daqiqa / daqiqa), «Boshlash» / «Davom etish» → varaq. Darslardan keyin «Oxirgi natija» (eng yangi baholangan onlayn/qogʻoz urinish: foiz, toʻgʻri soni → natija ekrani). «Toʻliq jadval» → «Haftani koʻrish»; «💬 Ustozga yozish» — avvalgidek. Testlar yuklanmasa «Bugun» baribir ochiladi (xato «Testlar» tabida). Yangi API yoʻq. Testlar: Mini App 6 ta; Storybook `WithTests`; 320 px da gorizontal siljish yoʻq. Eslatma: «oxirgi natija» faqat F9 testlaridan (eski offline testlar `/tests/student` da sarlavhasiz) — keyin kerak boʻlsa API kengaytiriladi.

### ✅ T-264 · Oʻquvchi tablari: «Testlar» (M-STU-06) «Jadval» oʻrniga

- **Qaror:** Q-139 · **AC:** Bugun · Testlar · Natijalar · Profil; jadval — «Bugun» ichida.
- **Bajarildi (2026-12-15, PR #271, 39+40-band):** pastki menyu Bugun / Testlar / Natijalar / Profil; jadval — «Bugun»dagi «Bu hafta» bloki va «Haftani koʻrish» orqali. Holat shu yerda T-263 PR'ida belgilandi.

### ✅ T-265 · Oʻquvchi «Profil»: ota-onani ulash va sozlamalar

- **AC:** «👨‍👩‍👧 Ota-onamni ulash» (T-222 havolasi, ulangan ota-onalar roʻyxati), bildirishnoma sozlamalari.
- **Bajarildi (2026-12-17):** M-STU-04 «Ota-onam» boʻlimi: ulangan ota-onalar (`GET /students/:id` — ism, kimi, «Botga ulangan / Ulanmagan»; telefon oʻquvchiga koʻrinmaydi) va «👨‍👩‍👧 Ota-onamni ulash» (T-222 havolasi). «Bildirishnomalar»: `GET|PATCH /notifications/preferences` (T-109) asosida kalitlar, optimistik; majburiylari yoqilgan va oʻchmaydi. API: oʻquvchiga faqat oʻziga boradigan turlar (`STUDENT_NOTIFICATION_TYPES`: onlayn test ochildi/eslatma, test natijasi/tuzatildi, eʼlon, markaz javobi, qabul qilindi). Xodim «Oʻquvchi koʻrinishi»da bildirishnomalar boʻlimi koʻrinmaydi (oʻziniki emas). Testlar: unit 2 (API), int 1, Mini App 3; Storybook `Guardians`.

### ✅ T-266 · Ota-ona sozlamalari: farzand boʻyicha xabarlar

- **AC:** C-04 da farzand boʻyicha bildirishnoma turlari, haftalik hisobot kuni.
- **Bajarildi (2026-12-17):** migratsiya `0060` (expand): `child_notification_preferences` (ota-ona + farzand + tur), `notification_settings.weekly_report_day` (ISO 1–7, standart 7 — yakshanba). Kontrakt `child-notification-settings.ts` (`CHILD_NOTIFICATION_TYPES` — faqat ixtiyoriy turlar: kechikdi, test natijasi, natija tuzatildi, baho, qarz eslatmasi, haftalik/oylik hisobot). API `GET|PATCH /guardian/notification-settings` (faqat ota-ona — boshqa rol 403, begona farzand 404, majburiy tur 400, audit). `notify` `payload.studentId` boʻyicha filtrlaydi (kechikdi, natija tuzatildi payload'iga `studentId` qoʻshildi). Haftalik hisobot cron'i har kuni 19:00, faqat kuni bugun boʻlgan ota-onalarga. Mini App: «Koʻproq» → «Bildirishnomalar» va C-04 «Sozlamalar»dan `/notifications` — farzand chiplari, turlar (darhol saqlanadi), hafta kuni; Storybook `C04_NotifySettings`. Testlar: int 4, unit 2 + 2.

## F9 — Oʻz onlayn test tizimimiz (ADR 0013, `plan-2026-12.md` §C)

### ✅ T-270 · Domen: kalit parseri va baholash dvigateli

- **Talablar:** FR-TST-2, BR-41…BR-44
- **AC:** `parseKey` (ketma-ket / raqamlangan, kirill, raqam, aniq xato matnlari), `normalizeChoice/Text/Numeric`, `gradeAttempt` (millipoint, `choice/any/numeric/text/void`, bloklar, clamp), shkalalar (`percent`, `five_point`, `dtm189`); utest 01 §9 jadvalidagi 24 holat + fast-check.
- **Bajarildi (2026-12-13):** `packages/domain/src/tests/online/`: `normalize.ts` (variant: lotin/kirill/raqam/①; matn: NFKC, apostrof, tinish, `uz+cyr` translit, `ignoreSpaces`; raqam: mingliklar, vergul, `1/2` — aniq ratsional `bigint`, tolerance inklyuziv, float xatosi yoʻq), `key.ts` (`parseKey` ketma-ket / raqamlangan, aniq xato matnlari, `KEY_LIMITS`), `grade.ts` (`gradeAttempt` millipoint, `choice/any/numeric/text/void`, bloklar, jarima, yigʻindi 0 dan past emas, `validateSections`, shkalalar `percent/five_point/dtm189/none`). Kirill/raqam qoidalari skdmath `quick-key.ts` bilan bir xil (birlashishda farq qilmaydi). Testlar: utest 01 §9 dagi #1–16, #19–20, #22–24 (#17–18 Rasch — T-281, #21 eskirgan kalit — T-277; #8–10 `multi` — LG AC'da yoʻq, T-280 da) + fast-check xossalari; 34 ta test.

### ✅ T-271 · Onlayn test: migratsiya va kontrakt

- **AC:** `tests.mode/question_count/scale/settings/file_id/key_version`, `test_answer_keys`, `test_attempts`, `test_results.score_milli` (expand); Zod sxemalar.
- **Bajarildi (2026-12-13):** `0055_online_tests.sql` (faqat expand): `tests.mode` (standart `offline` — eski testlar oʻzgarishsiz), `question_count` (1..200, onlaynda majburiy), `scale`, `settings`, `online_sections` (bloklar, millipoint; offline `sections` shakli oʻzgarmadi), `file_id`, `key_version`; `test_answer_keys` (PK test+savol), `test_attempts` (bir test — bir urinish, `client_seq`, ochiq urinishlar muddati boʻyicha qisman indeks, topshirilganda `submitted_at` majburiy), `test_results.score_milli`. `@lg/contracts` `online-tests.ts`: `TEST_MODES`, `TEST_SCALES`, `ATTEMPT_STATUSES`, `OnlineTestSettingsSchema`, `ExpectedAnswerSchema` (domen `Expected` bilan bir xil), `OnlineSectionSchema`, `AttemptAnswersSchema`. API javoblari oʻzgarmagan (T-272 da). Testlar: kontrakt (5), migratsiya int (2), API tests/results/grades/reports int 86/86.

### ✅ T-272 · API: onlayn test yaratish, kalit, fayl, ochish/yopish

- **AC:** RBAC (`test.manage`, guruh scope), kalit faqat xodimga, audit, forbidden testlari; ochilganda oʻquvchilarga «Test ochildi».
- **Bajarildi (2026-12-13):** `POST /tests/online`, `GET|PATCH /tests/:id/online` (sozlamalar, boʻlimlar, `fileId`; urinish boshlangach savollar soni va boʻlimlar — 409 `TEST_HAS_ATTEMPTS`), `PUT|GET /tests/:id/key` (matn `1-a 2-b…`/`abcd…` yoki aniq javoblar; BR-44 xatolari `details`da; qayta kiritilsa `key_version + 1`; auditda kalitning oʻzi yoʻq), `POST /tests/:id/open|close` (kalit toʻliq boʻlmasa 409 `KEY_INCOMPLETE`; ochilganda bitta `OnlineTestOpened` outbox eventi — bot xabari T-276). Holat `settings.opensAt/closesAt` dan: draft / scheduled / open / closed. Boshqa guruh ustoziga 404. Testlar: int 5, unit 4; tests moduli int 26/26.

### ✅ T-273 · API: urinish — boshlash, avtosaqlash, topshirish, muddat

- **Talablar:** BR-45, BR-46 · **AC:** bir urinish, server `deadline_at`, `client_seq` idempotent, kech javob rad, sweeper; natija → `test_results` (FR-GRD-6 xabari oʻzgarishsiz).
- **Bajarildi:** `POST|GET /tests/:id/attempt`, `PUT …/attempt/answers`, `POST …/attempt/submit` — faqat oʻz guruhidagi
  oʻquvchi (boshqa rol 403, boshqa guruh 404). Muddat = vaqt chegarasi va test yopilishining eng ertasi; ustoz ertaroq
  yopsa urinish ham tugaydi; tarmoq uchun 10 s imtiyoz. Kech saqlash — 409 `ATTEMPT_CLOSED`, urinish saqlangan javoblar
  bilan yopiladi. Har daqiqa sweeper (`tests.attempt-sweeper`). Natija `test_results` (`score_milli`); ota-ona xabari —
  eʼlon qilinganda, oʻzgarishsiz. Qayta baholash (BR-46) — T-277.

### ✅ T-274 · Mini App ustoz: test yaratish (MT-12), kalit (MT-13), test sahifasi (MT-14)

- **Bajarildi (2026-12-14):** Guruh → Testlar: ikkinchi tugma «Onlayn test» (faqat asosiy ustoz), roʻyxatda «Onlayn» belgisi va MT-14 ga oʻtish (`TestItem.mode`). MT-12: nom, savollar soni; «Qoʻshimcha» — variantlar (A–D/A–E), vaqt, yopilish vaqti → MT-13: bitta matn maydoni, jonli katakchalar (boʻshi sariq), server xatolari savol boʻyicha; qoralamada «Saqlash va ochish», ochiq/yopiqda «Saqlash» (qayta baholanadi). MT-14: holat, kalit toʻliq emasligi, topshirganlar soni, vaqt/yopilish, «Eng qiyin 5 savol» (toʻgʻri/javobsiz %); ochish/yopish, «Kalitni tuzatish». Oqim testi 1, yordamchi testlari 2; 320 px — roʻyxat, sahifa, kalit siljishsiz. **Qolgani:** Excel/PDF eksportni Mini App'dan yuborish, guruhga yuborish (bot xabari T-276 da avtomatik), bloklar/yozma/shkala sozlamalari, topshirganlar roʻyxati va oʻrtacha.

### ✅ T-275 · Mini App oʻquvchi: testlar (M-STU-06), topshirish (M-STU-07), natija (M-STU-08)

- **AC:** javoblar varagʻi + «Tez kiritish», navigator, avtosaqlash belgisi, offline navbat, boʻsh savollar ogohlantirishi; 320 px da gorizontal siljish yoʻq.
- **Bajarildi (2026-12-14):** API `GET /tests/online/mine` (`results.view`, faqat oʻquvchi; qoralamalarsiz, ochiqlari tepada). Mini App: «Natijalar» → «Onlayn testlar» → roʻyxat (holat, muddat, ball) → boshlash (tasdiq) → javoblar varagʻi: server vaqtidan taymer, N/M, «Saqlandi/Saqlanmoqda/Internet yoʻq» belgisi, «Tez kiritish» (`abcd…`, `1a 2b`, kirill, «-»), navigator, variant yoki yozma javob; avtosaqlash 0,7 s, `clientSeq`, offline navbat (localStorage, ulanganda yuboriladi); topshirishda javobsizlar soni ogohlantiriladi; vaqt tugasa natijaga oʻtadi → natija (ball, foiz, baho, ✅/❌/⬜). Tekshiruv: int 2, unit 6, oqim testi 1; 320 px — roʻyxat, varaq (6 variant), tasdiq, natija gorizontal siljishsiz. **Fayl (2026-12-14):** yangi maqsad `test_paper` (PDF/rasm, `test.manage`); `PATCH /tests/:id/online` faqat shu maqsaddagi faylni qabul qiladi (boshqasi 400 `FILE_INVALID`); oʻquvchi — `GET /tests/:id/attempt/file` faqat urinishni boshlagach (vaqt boshlanmasdan savollar koʻrinmaydi), 5 daqiqalik havola. Mini App: MT-14 da «Savollar fayli» (yuklash → biriktirish), varaqda «Savollarni ochish». Int test 1, oqim testi kengaytirildi. **Qolgani:** savollar boʻyicha javoblarni koʻrsatish (`reveal`).
- **Bajarildi (2026-12-14, qolgan qismi — M-STU-08 «Javoblar»):** `AttemptView.review` (`AttemptReviewItem`: savol, sizning javob, toʻgʻri javob, holat `correct/wrong/blank/void`) va `reveal`. Faqat tugagan urinishda (`submitted/expired`): `after_submit` — doim, `after_close` (standart) — test yopilgach (`stateOf = closed`, `my-tests` bilan bir xil), `never` — hech qachon; aks holda `review: null` va javobda kalit umuman yoʻq. Holatlar urinishning saqlangan natijasidan, toʻgʻri javob hozirgi kalitdan; urinish kalit versiyasi eskirgan boʻlsa (T-277 qayta baholash tugamaguncha) — `null`. Bekor qilingan savolda toʻgʻri javob `null`. Qogʻoz urinishlar (T-279) ham shu jadvaldan. Mini App: natija ekranida «Javoblar» roʻyxati (320 px da oʻraladi), `after_close` da «yopilgach koʻrinadi» maslahati. Unit 6 ta, int 5 ta, Mini App 3 ta test.

### ✅ T-276 · Bot: test ochildi, muddat eslatmasi, natija

- **Bogʻliq:** T-272, T-273 · **Talablar:** FR-TST-4, F9 · **Bajaruvchi:** Claude
- **Bajarildi (2026-12-13):** `tests/online-test-notifier.ts`: `OnlineTestOpened` → guruhda bugun faol, botga ulangan oʻquvchilarga «Yangi test» (muddat Toshkent vaqtida, vaqt chegarasi); cron `tests.online-reminder` (har 5 daqiqa) — muddatiga ≤ 1 soat qolgan ochiq testlarda hali topshirmaganlarga eslatma. Ikkalasi ham dedupe kaliti (test + oʻquvchi) bilan bir marta. Natija ota-onaga — mavjud eʼlon oqimi (`TestResultsPublished` → T-302 `TestResultsNotifier`). Yangi turlar `online_test_opened`, `online_test_reminder` (majburiy emas), migratsiya `0056` (faqat CHECK). Int test 3 ta.

### ✅ T-277 · Qayta baholash (kalit tuzatilsa), `void`, audit, xabar

- **Bogʻliq:** T-273 · **Talablar:** BR-42, BR-46, FR-TST-5 · **Bajaruvchi:** Claude
- **Bajarildi (2026-12-13):** kalit oʻzgarsa (`PUT /tests/:id/key`) yoki savol bekor qilinsa (`POST /tests/:id/questions/:q/void` — hammaga toʻliq ball, eski kalit auditda) `key_version + 1` va `OnlineTestKeyChanged` eventi. `AttemptsRegradeService` (worker): eski versiya bilan baholangan yopilgan urinishlar har biri oʻz qulfida qayta baholanadi (idempotent). Ball oʻzgarsa — `test_results` versiyasi +1, audit `test.attempt.regrade` (eski/yangi ball); oʻzgarmasa natija tegilmaydi. Test eʼlon qilingan boʻlsa — faqat oʻzgarganlarga (oʻquvchi va ota-onalari) `test_result_changed` xabari. Migratsiya `0057` (faqat CHECK). Int test 3 ta.

### ✅ T-278 · Savol tahlili, «Eng qiyin 5 savol», eksport

- **Bogʻliq:** T-277 · **Talablar:** FR-TST-6 · **Bajaruvchi:** Claude
- **Bajarildi (2026-12-13):** `packages/domain/src/tests/online/analysis.ts` — `analyzeItems` (sof): qiyinlik (toʻgʻri ulushi), boʻsh ulushi, diskriminatsiya (yuqori/quyi 27%, kam topshiruvchida `null`), variantlar taqsimoti (`normalizeChoice`, boshqasi `other`), «Eng qiyin 5 savol» (bekor qilinganlarsiz; teng boʻlsa diskriminatsiya, keyin raqam). API: `GET /tests/:id/analysis` (JSON) va `GET /tests/:id/analysis.xlsx` (Excel: savol, %, variantlar, izoh) — `test.manage` + guruh doirasi; faqat yopilgan urinishlar (`submitted/expired`). Domen testi 4 ta, int test 3 ta. **Qolgani:** PDF eksport va ekran — T-274/T-275 UI bilan.

### ✅ T-279 · Qogʻoz test: javoblar qatorini kiritish, Excel'da `answers` ustuni

- **Talablar:** FR-TST-7 · **Bajaruvchi:** Claude
- **Bajarildi (API, 2026-12-14):** domen `parseAnswerRow` — kalit bilan bir xil yozuv (`abcd…`, `1a 2b`, kirill, raqam), boʻsh savol xato emas (`-`/`_`, qisqa qator); xato — ortiqcha javob yoki variant emas. `PUT /tests/:id/paper` `{ studentId, answers }` (`test.manage` + guruh doirasi): kalit toʻliq boʻlmasa 409 `KEY_INCOMPLETE`, oʻquvchi test sanasida guruhda boʻlmasa 404, oʻquvchi onlayn yechayotgan boʻlsa 409 `ATTEMPT_IN_PROGRESS`. Onlayn urinish bilan bir xil baholanadi (`test_attempts` topshirilgan + `test_results`), qayta kiritilsa almashtiriladi (natija versiyasi +1), kalit tuzatilsa T-277 qayta baholaydi. Audit `test.paper.enter` (eski/yangi ball). Domen testi 2, int test 3. **Excel (2026-12-14):** `GET /tests/:id/paper/template.xlsx` (kod, F.I.Sh, «Javoblar»; test kunidagi guruh, ustoz kodlari), `POST /tests/:id/paper/preview` (hech narsa saqlanmaydi: kod/ism moslash, qator xatosi savol boʻyicha), `PUT /tests/:id/paper/batch` (test bir marta tekshiriladi; har qator alohida baholanadi, xato qatorlar `failed`da). Int test 1. **Mini App (2026-12-14):** MT-14 → «Qogʻoz javoblarini kiritish»: `GET /tests/:id/paper` (test kunidagi guruh, javoblar `ab-d-`, ball, holat); oʻquvchini tanlab bitta maydon + jonli katakchalar, «Saqlash» → keyingi kiritilmagan oʻquvchi; onlayn yechayotganda tahrir oʻchiq. Ekran testi 2. **Excel Mini App'dan (2026-12-17):** shu ekranda «Excel orqali» bloki — shablon bot chatiga (`POST /tests/:id/paper/template/send`, T-154 bilan bir xil; botga ulanmagan — 409 `NO_TELEGRAM`), `.xlsx` tanlanadi (≤ 5 MB) → oldindan koʻrish: mos qatorlar javoblari bilan, ism oʻxshashligi — «Ha, shu / Yoʻq» (BR-35, tasdiqlanmaguncha saqlash oʻchiq), saqlanmaydigan qatorlar sababi bilan; «Saqlash (N ta)» → `PUT …/paper/batch`, natija: nechta saqlandi va `failed` sababi bilan. Bitta oʻquvchi ikki qatorda boʻlsa — pastdagisi. Ekran/mantiq testi 3, int test 1.

### 🟨 T-320 · Savollar ilovada: tayyor testni import (Excel/CSV/Word), yaratish, biriktirish, yechish

- **Sabab (egasi, 2026-12-18):** «test yaratish, o'quvchilarga ishlatish, tayyor testni import qilish». Audit: `docs/test-audit-2026-12-18.md`. Talablar: FR-TST-1, FR-GRD-4 · **Bajaruvchi:** Claude
- **PR a (import):** migratsiya `0062` (`tests.questions` jsonb, expand). Domen `questions-import.ts` (jadval va Word matni → savollar, qator raqamli xatolar). API: `GET online/questions/template.xlsx`, `POST online/questions/template/send`, `POST online/questions/preview` (xlsx/csv/docx, saqlanmaydi), `POST online/questions` (bir yoki bir necha guruhga), `GET|PUT :id/questions`. Mini App: Testlar → «Fayldan test yuklash» (nom, fayl, ko'rib chiqish, xatolar, saqlash). `AttemptView.questions` (kalitsiz).

### ✅ T-280 · Shablonlar, bloklar (DTM), yozma javoblar

- **Talablar:** FR-TST-1, FR-TST-2, BR-41…BR-44 · **Bajaruvchi:** Claude
- **Bajarildi (2026-12-19):** `ONLINE_TEMPLATES` (`@lg/contracts`): «Oddiy» (30, foiz), «Maktab» (20, 5 ballik), «DTM 90» (3 × 30 savol: 3.1 / 2.1 / 1.1 ball, `dtm189` — jami 189). MT-12: shablon chiplari (qurilmadagi «Oxirgi» chip — boshida), «Qoʻshimcha»da yozma savollar soni (oxirgi N ta, `settings.writtenCount`). Domen `parseWrittenKey` (qator: `31: 12,5` yoki `32: Navoiy | Navoi`; bitta son — `numeric`, qolgani — `text` `uz+cyr`). `PUT /tests/:id/key` `{ text, written }`: yozma qism yetishmasa 400 (qaysi savol). MT-13: yozma javoblar maydoni. `AttemptView.writtenFrom` — oʻquvchi varagʻida yozma savol faqat yozish maydoni. Baholash dvigateli oʻzgarmadi (`gradeAttempt` avval ham `numeric/text` bilan ishlagan). Testlar: domen 8, API unit 2, int 4 (yozma kalit, baholash 12.5 ≡ 12,5, RBAC), Mini App 4. **Qaror:** Maktab shablonida 5 ballik chegaralar standart 86/71/56. **Qolgani:** blok chegaralarini qoʻlda tahrirlash ekrani (hozir faqat shablondagi bloklar).

### ✅ T-281 · Rasch (≥ 15 topshiruvchi) va daraja

- **Talablar:** FR-TST-6, F9 · **Bajaruvchi:** Claude
- **Bajarildi (2026-12-19):** domen `raschScores` — sof, deterministik JMLE (60 qadam; chekka ballarga 0.5 tuzatish; hamma toʻgʻri/hamma xato savollar chiqariladi); standart ball = 50 + 10·z (0..100). `levelOf`: A+ ≥ 70, A ≥ 65, B+ ≥ 60, B ≥ 55, C+ ≥ 50, C ≥ 46, pastda daraja yoʻq. API `GET /tests/:id/rasch` (`test.manage` + guruh doirasi; faqat yopilgan urinishlar; < 15 ta — `ready: false`, `needed: 15`). Mini App MT-14: «Daraja (Rasch)» boʻlimi. Hisob saqlanmaydi, `test_results` va ota-ona xabariga tegilmaydi. Testlar: domen 5, int (RBAC, 3 va 15 topshiruvchi). **Qaror (Q yoʻq, standart):** daraja chegaralari milliy sertifikat tizimiga moslab olindi; egasi boshqa chegara aytsa — `RASCH_LEVEL_CUTS` bitta joyda.

### ✅ T-524 · Roʻyxatlarda boʻlimlar va son (toʻlovlar ekrani uslubida)

- **Sabab (egasi, 2026-12-21):** «faqat toʻlovlar tarixida emas, oʻquvchilar va boshqa joylarda ham» — roʻyxatdan kerakli odamlarni tez ajratish, ismni oʻqish, son koʻrinishi. Uslub — MS-24 (PR #348): `Segmented`, yorliq yonida son. **Talablar:** FR-STU-5, FR-PAY-7 · **Bajaruvchi:** Claude
- **Bajarildi (2026-12-21):** MS-04 Oʻquvchilar — «Faol · Guruhsiz · Arxiv» soni bilan (arxiv tugmasi ekrandan chiqib ketardi); `GET /students?group=none`, `GET /students/counts` (qidiruv/fan/ota-ona filtri va scope bilan). MS-12 Guruhlar — «Joriy / Yakunlangan» soni (qidiruv bilan). Guruh kartochkasi — oʻquvchilar A–Z, «Hammasi · Qarzdor · Koʻp qoldirgan» (mavjud teglar: qarz, oyda ≥ 3 kelmadi). MS-09 Lidlar — bosqich tablarida son (`GET /leads/counts`, qidiruv bilan). MS-08 Qarzdorlar — «Jami qarz · N nafar» (`count`), ism yirik. Ism qalin (roʻyxat, guruh). Migratsiya yoʻq, yangi hisob-kitob yoʻq. Testlar: int 6 (shu jumladan 401/403), Mini App 5.
- **Fan/guruh filtri va ism tartibi (egasi, 2026-12-21, prod skrinshoti):** «Barcha fanlar» kurslar jadvalidan olinardi — prod'da yagona kurs «1-guruh», hamma guruh shu kursda, «Fan» yorligʻi boʻsh, shuning uchun roʻyxatda faqat «1-guruh». Endi fan — guruhlardagi «Fan» yorligʻidan (toza, takrorsiz; yorliq yoʻq boʻlsa — 2+ kurs boʻlsagina kurslar), alohida «Barcha guruhlar» (nom koʻrsatishda tozalanadi: «Kimyo(2-guruh)» → «Kimyo (2-guruh)», tabiiy raqam tartibi). `GET /students?subject=`, counts'da `groupId/subject`. Ism (A–Z) — `search_name` apostrofsiz, `C` tartibida (`sortKeyUz`): ʻ/'/’ va kichik harf tartibni buzmaydi. Maʼlumot oʻzgartirilmadi.
- **Qolgani (qaror kerak):** oʻquvchilar roʻyxatida «Qarzdor» boʻlimi (qarz billing'da — serverda modul chegarasi orqali filtr kerak); qarzdorlar bucket'lari soni; davomat oylik koʻrinishida «koʻp qoldirganlar» roʻyxati; baholar/natijalar — «past ball»lar ajratmasi (chegara qarori kerak); lidlar — «sinov darsi bugun/ertaga» ajratmasi.

### 🟨 T-525 · Dekabr 2026 hisoblarini qayta ochish

- **Sabab (egasi, 2026-12-20):** toʻlov dekabrdan boshlanishi kerak. 2026-12-03 da «Hisobni noldan boshlash»da dekabr ham tanlangan: 106 ta dekabr hisobi bekor boʻlgan, dekabr uchun olingan toʻlovlar avans boʻlib turibdi va 1-yanvarda yanvarga oʻtib ketardi. **Talablar:** BR-3, BR-12, BR-39 · **Bajaruvchi:** Claude
- **Yechim:** `billing:reopen-month` (avval koʻrish, keyin koʻrilgan jami bilan yozish; bitta tranzaksiya; takror ishga tushsa yozmaydi), `ops-reopen-month.yml` (`production` tasdigʻi, yozishdan oldin backup).
- **Qolgani:** prod'da koʻrish va yozish — **2026-12-31 gacha**. Buyruq qiymatlari: `period=2026-12`, `due=2026-12-28`, `full=10117,10118,10120,10121,10122,10123,10124`, `skip=10003,10020,10116` (10003/10020 — 2–3-dekabrda toʻlagan, pul oktabrga ketgan; 10116 — dekabrda darsga kelmagan: egasi hal qiladi).

### ✅ T-526 · Yopiq oy qarzi to'lov bekor qilinganda qaytmasin

- **Sabab (egasi, 2026-12-24):** «dekabrdan boshlab hisob kitobni boshlaymiz undan oldingi hisob kitob qolmasin». Prod: noyabrni yopgan to'lov 21-dekabrda storno qilingach, noldan boshlangan noyabrning 600 000 qarzi qaytib chiqdi. **Talablar:** BR-39, BR-16, BR-12 · **Bajaruvchi:** Claude
- **Bajarildi (2026-12-24):** `ClosedMonthStornoService` — storno tranzaksiyasida yopiq oyning bo'shagan qoldig'i `write_off` bilan kechiriladi (audit `billing.closed_month.forgive`); ochiq oylar, qayta ochilgan oy (T-525) va keyin kiritilgan eski qarz (T-145) qarzi qaytadi. Oy yopish bilan parallel storno — advisory lock. Migratsiya yo'q, ekran o'zgarmagan. Testlar: int 10 (pul invariantlari, parallel storno, yopish bilan poyga).

### ✅ T-527 · Mini App qulaylik auditi: 12 ta aniq xato va «Noldan boshlash»ning joyi

- **Sabab (egasi, 2026-12-25):** qulaylik auditida 12 ta aniq xato topildi; ustiga dekabrdagi asosiy xato (joriy oyni adashib kechirish, T-525) takrorlanmasin. **Talablar:** FR-PAY-2, FR-PAY-3, FR-DASH-1, FR-DASH-5, FR-STU-5, FR-ATT-5, BR-12, BR-16, BR-39, BR-40 · **Bajaruvchi:** Claude
- **Pulga yaqin:** (1) toʻlov holatida oy nomi koʻrinadi; (3) `coverageFit` — muddat summaga mosligi: qisqa/uzun — ogohlantirish, > 62 kun ortiq **va** > 2 barobar uzun — 400 `COVERAGE_TOO_LONG`; faol guruh narxi nomaʼlum boʻlsa tekshirilmaydi; (7) hamma toʻlov bekor qilinsa sozlash qaytadi (joriy oydan oldingi hisob boʻlmasa); (9) «eski qarz bilan (+…)» — `GroupPaymentRow.olderDebt`. Hisoblash qoidalari va eski yozuvlar oʻzgarmadi, migratsiya yoʻq.
- **Koʻrinish:** (2) «Qoʻshish» doim koʻrinadi, sababi maydon ostida; (4) `billingPending` — «Hisoblanmoqda…»; (5) dashboard puli keshsiz; (6) «Hammasi joyida» faqat rostdan ish yoʻqda; (8) «Toʻlovni bekor qilish»; (10) karta yoʻq — nima qilish aytiladi; (11) tanishtiruv matni; (12) `GET /billing/balances?ids=` — roʻyxat qarzi bitta soʻrovda.
- **MS-36** menyudan Sozlamalar ichiga koʻchdi; joriy oy tanlansa — alohida ogohlantirish va tasdiq (BR-39 qoidasi oʻzgarmadi).

### ✅ T-529 · Toʻlovda oy tanlash va «Dekabr toʻlangan»

- **Sabab (egasi, 2026-12-25):** qulaylik auditi 1- va 3-taklif. Prod: 4 toʻlovda muddat «yanvar», puli esa dekabrni yopgan; bekor qilingan 9 toʻlovdan 5 tasi «Sana xato». **Talablar:** FR-PAY-1, FR-PAY-2, FR-PAY-7, FR-PAY-8, BR-12, BR-16, BR-39, BR-40 · **Bogʻliq:** T-195, T-196, T-527 · **Bajaruvchi:** Claude
- **Pul/hisob:** muddat endi hisobning oʻzidan (`coverageRange`, `CoverageAccountRepository`), oldingi toʻlov yozuvidan emas; `coverageFit` va `COVERAGE_TOO_LONG` (T-527) olib tashlandi — sana yozilmagani uchun kerak emas, eski ilova yuborgan sana olinmaydi. Keyingi oylar narxi — generator shartlari bilan (`FutureMonthsRepository`; test uni generator yozgan hisob bilan solishtiradi). Taqsimot, ledger va eski yozuvlar oʻzgarmadi, migratsiya yoʻq.
- **MS-07:** oy tugmalari (`preview.coverage.months`), «Avval dekabr yopiladi…», qisman oy, «Yana oylar» (12 oy oldindan), chekka yoziladigan muddat. Qoʻlda yozilgan summa oy bosilganda almashmaydi — tugma bilan soʻraladi.
- **MG-01, MS-05:** «Dekabr toʻlangan» / «qisman toʻlangan» (`ledger/:id/summary` → `paidMonths`), bosilsa chek / toʻlov; MG-05a chekida «Qaysi oy uchun» — yopilgan va oldindan toʻlangan oylar (`periods`).

### ✅ T-533 · Bekor qilingan toʻlov «toʻlangan» boʻlib koʻrinmasin

- **Sabab (mustaqil koʻrik, 2026-12-25):** «Toʻlovlar» (guruh) va «Toʻlanmagan» roʻyxati taqsimotni storno filtrisiz qoʻshardi; prod'da bitta oʻquvchining 600 000 dekabr qarzi koʻrinmayotgan edi. **Talablar:** FR-PAY-2, FR-PAY-7, FR-PAY-9, BR-11, BR-12, BR-16 · **Bogʻliq:** T-225, T-530 · **Bajaruvchi:** Claude
- **Bajarildi (2026-12-25):** ikkala soʻrov `lineAllocatedSql` bilan; qarzdorlarda «Oxirgi toʻlov» sanasi ham bekor qilinganini olmaydi. `payment_allocations` va `payments` oʻqiladigan qolgan soʻrovlar koʻrildi — filtr joyida. Guruh roʻyxatida «Toʻladi» roʻyxat yangilanguncha band. Migratsiya yoʻq, eski yozuvlar oʻzgarmaydi.

### ✅ T-530 · Direktorning kundalik ishini qisqartirish (audit: 4-, 5-, 6-, 7-, 9-, 10-taklif)

- **Sabab (egasi, 2026-12-25):** qulaylik auditi takliflari; har biri alohida commit — istalgani qaytarilsa boʻladi. **Talablar:** FR-STU-5, FR-DASH-5, FR-PAY-7, FR-STU-4, BR-20, BR-21, Q-93, Q-100 · **Bogʻliq:** T-527 · **Bajaruvchi:** Claude
- **(4) «Ketdi»:** `POST /students/:id/leave` (`student.manage`) — hamma ochiq aʼzolikni `left` bilan tugatadi va arxivlaydi, bitta tranzaksiya, audit; kelajak sana — 400, rejali chiqish — 409. Qarz oʻchmaydi, tasdiqda aytiladi.
- **(5) Bosh sahifa:** 4 tezkor amal; «Qabul» — faqat ishi bor qatorlar; tushum «Guruh» kesimida ochiladi.
- **(6) Toʻlovlar:** qarzdorlar tepada; bir necha oy qarz boʻlsa oy nomlari (`GroupPaymentRow.debtPeriods`).
- **(7) Menyu:** 12–14 band, qolgani «Boshqa boʻlimlar»da; hech bir band oʻchirilmagan.
- **(9) Qarzdorlar:** «Xabar bormaydi» belgisi, soni va filtri (`?unreachable=true`); botni bloklagan ota-ona ham yetib bormaydi deb sanaladi. Avtomatik eslatmalar qoidasi (BR-21) oʻzgarmadi.
- **(10) Nomlar:** 11-ux §2 «Bitta narsa — bitta nom». MS-07 dagi qarz ham minussiz (T-529 ustiga qoʻyilganda).

### ✅ T-531 · Oy oʻrtasida guruh almashgan oʻquvchida oy ikki marta hisoblanmasin

- **Sabab (egasi, 2026-12-25):** T-527 koʻrigida topilgan xavf int testda tasdiqlandi: toʻlamagan oʻquvchi koʻchirilib, keyin «Toʻlov holati» saqlansa, oy ikkala guruhda yozilardi (600 000 + 160 000); koʻchgan guruhi toʻxtab davom etganda ham shunday (toʻlaganda ham). Prod'da koʻchirish hali boʻlmagan — taʼsirlangan oʻquvchi yoʻq. **Talablar:** BR-3, BR-4, BR-6, BR-12, BR-16, Q-102, Q-103 · **Bogʻliq:** T-145, T-527, T-529 · **Bajaruvchi:** Claude
- **Bajarildi (2026-12-25):** koʻchirish zanjirida (`enrollment.transfer` auditi, `billedChains`) shu oy bitta aʼzolikda yozilgan boʻlsa, qolganiga yozilmaydi — `billFirstMonth` va generator bir xil; sozlashda birinchi guruhdagidan oldingi kelgan sana birinchi guruhga yoziladi. Migratsiya yoʻq, eski yozuvlar oʻzgarmaydi. Testlar: `transfer-month.int.test.ts`.

### ✅ T-537 · Ortiqcha cheklovlarni yumshatish

- **Sabab (egasi, 2026-12-26):** «ortiqcha cheklovlar xalaqit beryapti» — cheklovlar roʻyxatidan tasdiqlangan bandlar. **Talablar:** FR-ATT-4, FR-ATT-6, FR-STU-3, FR-PAY-9, BR-3, BR-4, BR-12, BR-30, BR-31, BR-37, BR-39, BR-51, BR-52, Q-94, Q-117, Q-142 · **Bogʻliq:** T-145, T-527, T-531, T-532 · **Bajaruvchi:** Claude
- **Yoʻqolmaydigan yozuv:** internet tiklanganda server rad etgan davomat yoki baho «saqlanmadi» deb (oʻquvchi va dars bilan) koʻrsatiladi; vaqtinchalik xato (tarmoq, 5xx, 429) navbatda qoladi.
- **Baho:** muddat yoʻq (BR-37). **Davomat:** ustozga 3 kun (BR-30), tuzatish xabari bir marta va tunda emas (BR-31). Savol-javob muddati (BR-48) oʻzgarmadi.
- **Kelgan/ketgan sana (BR-51):** `POST /billing/enrollments/:id/dates/preview` va `…/dates` — bitta hisob yoʻli (koʻrish — tranzaksiya qaytariladi); domen `correctTuition`, `releaseExcess`. Mini App MS-23b.
- **Ota-onasi ulanmagan oʻquvchi (BR-52, Q-142):** ilova qisman ochiq; server: `PermissionsGuard` (`PARENT_REQUIRED`), `ScoreLock`, `ParentLinkService`; ekran: `ParentBar`, `ResultsLocked`. Testlar: `parent-lock.int.test.ts`, `parent-bar.test.tsx`. Migratsiya yoʻq. Web panelda hozircha yoʻq (ADR 0008).

### ✅ T-534 · Kirish yoʻllarida IP boʻyicha cheklov

- **Sabab (egasi, 2026-12-26):** yuk sinovida Mini App kirishi, refresh va poll yoʻllarida per-IP limit yoʻqligi koʻrindi. **Talablar:** FR-AUTH-1, FR-AUTH-4 · **Bajaruvchi:** Claude
- **Bajarildi:** chegaralar va hisobi — `modules/auth/login-limits.ts`, 07 §3; `trustProxy` ichki tarmoqqa cheklandi; 429 da veb va Mini App oddiy matn koʻrsatadi, sessiya uzilmaydi. Migratsiya yoʻq.

### ✅ T-532 · Oy oʻrtasida kelgan oʻquvchi: «Toʻliq oy» yoki «Qolgan darslar»

- **Sabab (egasi, 2026-12-25):** «oyni oʻrtasidan kelsa bu oʻquvchi oyni boshida toʻlov qiladimi yoki oy tugaguncha boʻlgan hisobni saqlaymi deb soʻrash kerak» — maket tasdiqlangan. **Talablar:** FR-STU-3, BR-3, BR-5, BR-12, BR-18, BR-39, BR-40, Q-95, Q-103 · **Bogʻliq:** T-134, T-145, T-529, T-531 · **Bajaruvchi:** Claude
- **Server:** `enrollments.first_month_full` (0066, faqat qoʻshiladi, standart `false` — hozirgi qoida); hamma hisob bitta joydan (`billedFrom`, `enrollmentLine`): birinchi oy, generator, sana tuzatish, kredit, toʻlov muddati. `GET /billing/first-month` → `askFullMonth` — savol kerakmi. Maydon yuborilmasa — qolgan darslar.
- **Mini App:** MS-04a «Yangi oʻquvchi», lidni aylantirish, MS-23a «Guruhga yozish», bot soʻrovini qabul qilish (kelgan kun — bugun; faqat Direktor/Admin). Botdagi bir bosishli tugma va web panel (ADR 0008) soʻramaydi — qolgan darslar.
- Testlar: `first-month-full.int.test.ts`, `first-month-flow.test.tsx`.

### ✅ T-535 · «Testlar»: pastki menyuda, bitta sahifada, bir nechta guruhga

- **Sabab (egasi, 2026-12-26):** maket tasdiqlandi — «Testlar» pastki menyuda, guruhga kirish shart emas; nom, fayl, javoblar bitta sahifada; bir nechta guruhga yoki tanlangan oʻquvchilarga; yordamchi ustoz ham test bera oladi. **Talablar:** FR-TST-1, FR-TST-3…7, FR-GRD-3, FR-GRD-5, BR-34, BR-45, BR-46, Q-62 · **Bogʻliq:** T-272, T-275, T-280 · **Bajaruvchi:** Claude
- **Baza va API:** `test_targets` (0067, faqat qoʻshiladi), `tests.group_id` boʻsh boʻlishi mumkin; `GET /tests/mine`, `PUT /tests/:id/online`, `PUT /tests/:id/targets`; qoidalar — ADR 0013 qoʻshimchasi.
- **Ekranlar:** MT-07, MT-12, MT-14, MT-01 («Bugun»da testlar), MG-01 «Test berildi»; Direktor/Admin — «Menyu» ichida, pastki menyusi oʻzgarmadi.
- **Tuzatilgan xatolar:** xabar savollar faylidan oldin ketardi; onlayn test natijasi «Natijalar» va ota-onaga bormasdi; forma 300, server 200 savol qabul qilardi; topshirish bilan birga kelgan oxirgi javoblar saqlanmasdi (kalit tuzatilganda ball notoʻgʻri sanalardi).
- **Keyin (contract):** `tests.group_id` va `tests_mirror_group_target` triggerini olib tashlash.

### ✅ T-536 · Koʻrikda topilgan besh xato

- **Sabab (egasi, 2026-12-26):** hamma sahifa koʻrigi; koʻrinish oʻzgarmaydi, faqat xato tuzatiladi. **Talablar:** FR-GRD-5, FR-RPT-2, FR-RPT-3, BR-16, BR-17, BR-18, BR-30, BR-33 · **Bajaruvchi:** Claude
- **Bajarildi:** tasdiqlash soʻrovida (Mini App, veb, roʻyxat) oʻquvchi, guruh, summa va kun (`ApprovalRequest.subject`); «Uy vazifasi» oʻrtachasidan faollik ajratildi (Natijalar, ota-ona xulosasi, `averageActivityGrade`) — reyting bali oʻzgarmadi; veb bosh sahifada «09:00»; `CopyField` uzun qiymatni sindiradi; 320 px da usul filtri sigʻadi. Migratsiya yoʻq.

### ✅ T-546 · Ota-onaga oʻquvchining oʻrni (reyting) umuman koʻrsatilmaydi

- **Sabab (egasi):** «ota-onaga oʻquvchini reytingini koʻrsatmaslik kerak». **Talablar:** FR-RPT-3, Q-42 · **Bajaruvchi:** Claude
- **Bajarildi:** oylik xulosa shablonidan «Guruhdagi oʻrni» qatori olib tashlandi (payload'da kelsa ham chiqmaydi); ota-ona «Natijalar»idagi fayl izohida oʻrin tilga olinmaydi. API (`progress`, `results/student`), PDF/Excel va test sahifasi avvaldan yashirardi — endi fayl va oylik xabar ham test bilan qoplangan.
- Testlar: `notification.policy.test.ts`, `guardian-no-rank.test.ts`, `reports.int.test.ts`, `results.int.test.ts`.

### ✅ T-544 · Sinov nusxasi tekshiruvi: davomat, bot va ota-ona sahifasi

- **Sabab (29.12.2026 tekshiruvi, har biri qizil test bilan isbotlangan).** **Talablar:** FR-ATT-6, BR-16, BR-30, BR-31, BR-31a, FR-PAY-3, FR-RPT-2/3 · **Bajaruvchi:** Claude
- **Mini App:** telefon oflaynligida davomat va baho saqlash osilib qolmaydi — darhol navbatga; onlayn saqlangan darsning eski navbati yangisini bosib ketmaydi; «Toʻlov qilish»da summa tanlangan farzand qarzi (farzand almashsa ham); bekor dars oʻquvchining «Bugungi darslar»ida chiqmaydi; cheksiz (storno) qatorda raqamsiz «Chek» yoʻq va u ochilmaydi.
- **Bot:** webhook'da xato boʻlsa «Xatolik» javobi (avval jim); «Boshqa» sababi API xatosida va ikkinchi farzand tugmasida yoʻqolmaydi.
- **Server:** «kechikdi» → «kelmadi» ham aytiladi; ertalab ketgan tuzatishda «bugun» emas, sana; davomat xabari jobi vaqtincha xatoda qayta uriniladi; oylik xulosada boʻsh oʻrin qatori va haftalikda «soʻm soʻm» yoʻq; bekor qilingan toʻlov taqsimoti hisobni «toʻlangan» koʻrsatmaydi. Migratsiya yoʻq.

### ✅ T-538 · Davomat sahifasi va «Nega kelmadi?» soʻrovi

- **Sabab (egasi, 2026-12-26):** «Oʻquvchilar koʻpincha sababsiz dars qoldiradi… ota-ona va oʻquvchidan izoh talab qilish kerak» — maket tasdiqlangan. Prod'da oldindan aytish (`absence_notices`) 0 marta ishlatilgan edi: havola ota-ona ekranining eng pastida, oʻquvchida umuman yoʻq. **Talablar:** FR-ATT-1, FR-ATT-3, FR-ATT-7, FR-ATT-8, BR-30, BR-31, BR-31a, Q-143 · **Bogʻliq:** T-217, T-306 · **Bajaruvchi:** Claude
- **Server va bot:** `absence_asks`, `absence_reasons` (0068, faqat qoʻshiladi — eski kod bilan mos); 3 daqiqalik oynadan keyin savol, ertasi kuni bitta takror (`attendance.absence-reask`), sokin soat, oila chegarasi soʻrov egasi boʻyicha; bot /kelolmayman; oʻquvchiga `absence.notify` 🔸.
- **Mini App:** MT-02 qatori (baho katagi ochiq, holat navbat bilan, kelmaganda izoh yoʻq); sabab — MT-02, MT-06, MS-13, MS-05/MS-23 davomat tarixi; MG-08/M-STU-09 «Darsga kelolmayman» bosh ekranda. Web panel (ADR 0008) oʻzgarmadi.
- Testlar: `absence-reasons.int.test.ts`, `absence.test.ts` (bot), `lesson.test.tsx`, `absence.test.tsx`.

### ✅ T-543 · Ustoz va oila begona maʼlumotni koʻrmasin

- **Sabab (egasi, 2026-12-29):** toʻliq tekshiruv. **Talablar:** 02 §3, Q-63, Q-64, BR-13, BR-32, FR-ATT-7, FR-RPT-2 · **Bajaruvchi:** Claude
- **Bajarildi:** ota-ona telefoni ustozga suhbat, eʼlon va bogʻlanish uzilganda ham yoʻq; ota-ona xulosasida qarz faqat `billing.view` borga; oʻrinbosar va ketgan ustozga oʻtgan dars yopiq; boshqa guruhdagi ichki izoh va natija ustozga yoʻq, begona guruh `groupId` — 404; «kelolmayman» holatini faqat oʻz oʻquvchisiga; chekka faqat oʻzi yuklagan chek fayli; tasdiqlangan ota-ona asosiy boʻlib belgilanadi; hali boshlanmagan guruh hozirgisini yashirmaydi. Test: `staff-privacy.int.test.ts` (avval qizil). Migratsiya yoʻq.

### ✅ T-539 · Sana tuzatishda kredit ikki marta berilmasin

- **Sabab (T-537 koʻrigi, 2026-12-26):** ikki guruhda oʻqiydigan oʻquvchi bir guruhdan ketgan boʻlsa, uning BR-5/9 krediti keyingi oyda ikkinchi guruh qatoridan ayriladi. Ketgan sana keyingi oyga surilganda kredit yangi qatorga yana qoʻllanardi. **Talablar:** BR-5, BR-9, BR-51 · **Bajaruvchi:** Claude
- **Bajarildi:** `correctTuition` boshqa guruhda berilgan qismni ayiradi (`elsewhere`); testlar — `date-correction.int.test.ts` (avval qizil), domen property testi. Migratsiya yoʻq.

### ✅ T-542 · Guruh almashish, toʻxtatish va «Toʻlov holati»da pul xatolari

- **Sabab (egasi, 2026-12-29):** toʻliq tekshiruv. **Talablar:** BR-3, BR-4, BR-5, BR-12, Q-94, Q-96, Q-102, Q-103 · **Bajaruvchi:** Claude
- **Bajarildi:** «Toʻlov holati» chiqib ketgan guruhning 0 qilingan oyini qarz qilib qaytarmaydi va BR-5 kreditini saqlaydi; toʻxtatilgan guruh krediti bir marta beriladi; toʻxtab turganda keyingi kunga yozilgan oʻquvchi hisobsiz qolmaydi; xato koʻchirish olib tashlansa oʻquvchi eski guruhiga qaytadi; rejalangan koʻchish oyi va toʻxtatilgan guruhdan koʻchgan oy yoʻqolmaydi; bekor qilingan qoplovchi dars krediti beriladi; toʻlov avval eski **oy**ni yopadi; yakunlangan guruhning kelajakdagi qoʻshimcha darslari bekor boʻladi. Testlar: `credit-once.int.test.ts`, `group-change.int.test.ts` (avval qizil). Migratsiya yoʻq.

### ✅ T-541 · Rasch bali — Ona tili usuli, fanga qarab, birinchi topshiruvchidan

- **Sabab (egasi, 2026-12-29):** «Barcha loyihalarga Sherzod akaning Rasch metodidan qoʻshish kerak»; «hamma fanda har xil, shuni inobatga ol». **Talablar:** FR-TST-6, BR-42, BR-46, BR-53 · **Bogʻliq:** T-281 · **Bajaruvchi:** Claude
- **Bajarildi:** domen `raschScores` (etalon bilan bir xil — `rasch.fixture.json`), `RASCH_SUBJECTS`, `subjectOfGroups`; topshirgandagi ball `OnlineTestAttemptClosed` eventida saqlanadi (`RaschKeepService`), kalit oʻzgarsa qayta olinadi; eski testlar oldingi hisobda (`legacyRaschScores`). Migratsiya 0069 (faqat qoʻshiladi), 0070 (tugagan testlar — 1-versiya).
- **Mini App MT-14:** oʻsha boʻlim; 30 kishigacha «Dastlabki ball» izohi, yozma qismi bor fanda «test qismi bali», fan aniq boʻlmasa — sababi.
- **Keyin:** oʻquvchi va ota-onaga ball/daraja — egasi rozi boʻlsa; eski hisobni olib tashlash.

### ✅ T-540 · «Testlar» boʻlimi sinovida topilgan xatolar

- **Sabab (egasi, 2026-12-28):** «Testlar» boʻlimini boshidan oxirigacha sinab koʻrish. **Talablar:** FR-TST-1…7, BR-44, BR-45 · **Bajaruvchi:** Claude
- **Bajarildi:** testdan chiqib qaytganda javoblar oʻrnida turadi va keyingi oʻzgarishlar saqlanadi (BR-45); tugagan yoki vaqti kelmagan testda «Boshlash» yoʻq; boshlash oynasida nom, savol soni, vaqt; vaqt tugab yetib bormagan va internetsiz topshirishda ogohlantirish; kalitda takror raqam rad etiladi, kirill «С» = «c»; kalit tuzatilgach natija oʻzi yangilanadi; rejalashtirilgan testda «Hozir boshlash»; web panelda onlayn test «Qoralama» emas, eʼlon va Excel import yoʻq. Server va migratsiya oʻzgarmadi.
- Qoʻshimcha (29.12): DTM testida 90 savoldan kam boʻlsa ball va foiz ustoz/ota-onada butunga qirqilardi — endi hamma joyda aniq (BR-41).

### ✅ T-550 · Yangi koʻrinish: umumiy qismlar

- **Sabab (egasi, 2026-12-29):** «lg uchun yangi kuchliroq tizim hosil qilaylik»; namuna — Ustoz platformasi, maket tasdiqlangan («maqul»). **Talablar:** 11-ux §3 · **Bajaruvchi:** Claude
- **Bajarildi:** `packages/ui-tg`: boʻlim sarlavhasi va havolasi, qalin nomli qator, toʻla rangli belgi, tezkor tugmalar, son tepada turadigan katak, tanlagich, suzuvchi pastki panel, hafta qatori; yangi — `Avatar`, `LessonRow`, `HeroCard`, `Ring`, `BarRow`. Sahifa cheti hamma joyda 14 px. Mantiq, API va ruxsatlar oʻzgarmadi.
- Testlar: `new-look.test.tsx`; hamma rolning sahifalari 320, 375 (WebKit), 390, 1280 px da koʻrildi.

### ✅ T-545 · Pastki menyu «Yana» bilan, ☰ oʻrniga

- **Sabab (egasi, 2026-12-29):** yangi koʻrinishda telefonda ☰ va yon panel yoʻq, pastda: Bugun, Oʻquvchilar, Davomat, Moliya, Yana. **Talablar:** 11-ux §2, Q-145 · **Bajaruvchi:** Claude
- **Bajarildi:** direktor va administratorda bir xil 5 tab, ichki sahifalarda ham; «Yana» (9 bandgacha) va qidiruvli «Boshqa imkoniyatlar»; pul ishlari «Moliya»da — foydani koʻrmaydigan xodimda ham; «Orqaga» roʻyxatning oʻsha joyiga qaytaradi; yordam yoʻllari yangi menyuga moslandi; menyu koʻchgani bir marta aytiladi. Kompyuterda yon menyu qoldi. Ruxsatlar va API oʻzgarmadi.
- Testlar: `staff-menu.test.ts` (har ruxsatda hamma band bitta joyda), `phone-nav.test.ts`, `split-view.test.tsx`, `help.test.tsx`; e2e `view-mode.spec.ts`.

### ✅ T-551 · «Bugun» yangi koʻrinishda

- **Sabab (egasi, 2026-12-29):** tasdiqlangan maket — avval kun va son, keyin ish, keyin tahlil; tugma ish turgan qatorda. **Talablar:** FR-DASH-5, 11-ux §2, MS-01 · **Bajaruvchi:** Claude
- **Bajarildi:** hafta qatori va tanlangan kun darslari («Belgilash» shu yerda), koʻk karta (tushum, davomat), «Eʼtibor kerak» soni bilan, «Qabul» kataklari, natija halqalari, chiziqli tushum; kompyuterda ikki ustun. Oldingi imkoniyatlarning hammasi qoldi, takrorlari olib tashlandi. API, hisob-kitob va ruxsatlar oʻzgarmadi.
- **Qoʻshimcha (egasi, 2026-12-29):** kim toʻlagan-toʻlamagani sahifasi hamma joyda «Toʻlovlar» (oldin menyuda «Toʻlov kiritish»), oʻtgan toʻlovlar roʻyxati — «Toʻlovlar tarixi». «Yana» maketiga moslandi: «Boshqa imkoniyatlar» yonida jamlangan son yoʻq — ishlar «Eʼtibor kerak»da va bandning oʻzida soni bilan turadi. Bitta oʻquvchidan toʻlov olish formasi (MS-07, W-13) nomi oʻzgarmadi.
- Testlar: `staff-home-day.test.tsx`, `staff-todo.test.ts`, `home-intake.test.tsx`, `home-results.test.tsx`, `revenue-split.test.tsx`.

### ✅ T-572 · «Boshqa imkoniyatlar» — 16 oʻrniga 8 band

- **Sabab (egasi, 2026-12-30):** «Kompyuterdagi kirishlar kerak emas», soʻrovlar uchun doimiy tugma ortiqcha. **Talablar:** 11-ux §2, MS-01, MS-06, MS-21, MS-29 · **Bajaruvchi:** Claude
- **Bajarildi:** 8 band uch guruhda; bogʻlanish soʻrovi, tasdiqlash soʻrovi va cheklar kelganda «Eʼtibor kerak»da «Koʻrish» bilan (bittasida ismi yoki nima soʻralgani), «Bugun» soniga bogʻlanish soʻrovi ham qoʻshildi; «Kurslar va xonalar» bitta sahifada, Bayramlar shu yerda; Prognozlar Hisobotlar ichida. Hammasi qidiruvda (telefon va Ctrl K) va eski yoʻllarda bor. «Kompyuterdagi kirishlar» ekrani kodi bilan olib tashlandi; seanslar API va himoyasi oʻzgarmadi.
- **Qaror:** «Bugun»ni koʻrish ruxsati (`stats.operational`) olib qoʻyilgan xodimda soʻrovlar menyuda qoladi. Tasdiqlash soʻrovi rolga emas, `approval.decide` ruxsatiga qarab chiqadi. Arxiv filtri kurs va xonaga umumiy.
- Testlar: `staff-requests.test.tsx`, `staff-menu.test.ts`, `staff-todo.test.ts`, `phone-nav.test.ts`, `help.test.tsx`.

### ✅ T-552 · Oʻquvchi kartasi yangi koʻrinishda

- **Sabab (egasi, 2026-12-29):** tasdiqlangan maket; «mini app ga kirish degani kerak emas». **Talablar:** FR-STU-1/2/3, 11-ux §2, MS-05, MS-23 · **Bajaruvchi:** Claude
- **Bajarildi:** MS-05 va MS-23 bitta kartaga birlashdi: tepada 4 tugma (320/360 px da 2×2), «Umumiy» / «Natijalar» / «Toʻlovlar» boʻlaklari, 4 son, oylar boʻyicha toʻlov. «Mini Appʼga kirish» qatori yoʻq; «Telegramdan uzish» — «Tahrirlash» sahifasining pastida. API, hisob-kitob va ruxsatlar oʻzgarmadi.
- **Dumaloq davomat belgisi (egasi, 2026-12-29):** keldi / kelmadi / K / S / boʻsh kun — bitta umumiy `MarkDot` va `MarkGrid` (`packages/ui-tg/src/mark-dot.tsx`). Karta, oʻquvchi va ota-ona natijalari, oy taqvimi va davomat tarixi shundan foydalanadi; davomat olish qatori T-556 toʻplamida shunga oʻtadi. Bosiladigan joy 320 px da ham ≥ 44 px.
- Testlar: `mark-dot.test.tsx`, `student-card.test.ts`, `student-card-flow.test.tsx`, `student-profile.test.tsx`, `student-manage.test.tsx`.

### ✅ T-553 · «Mini Appʼga kirish» kodini olib tashlash

- **Sabab (egasi, 2026-12-29):** «mini app ga kirish degani kerak emas uni ortiqcha kodlarini ham tozalab tashla». Prodda 88 oʻquvchidan 1 tasida kod bor edi, u allaqachon ulangan. **Talablar:** FR-AUTH-1 · **Qaror:** Q-90, Q-128 · **Bajaruvchi:** Claude
- **Bajarildi:** 6 xonali kod hamma joydan ketdi (Mini App, web W-06, API, bot, contracts, i18n, testlar, story, qoʻllanma). Bot chaqirmaydigan `internal/student/link-by-phone` ham. Oʻquvchi raqami bilan ulanadi (T-229), «Telegramdan uzish» qoldi. Ruxsatlar va hisob-kitob oʻzgarmadi.
- **Keyingi bosqich:** `students.access_code_hash`, `students.access_code_updated_at` va `students_access_code_hash_uq` — bazada turibdi, hech kim oʻqimaydi va yozmaydi. Shu PR prodda ishlagach alohida migratsiya bilan olib tashlanadi (expand/contract). Audit yozuvidagi `student.access_code_reset` nomi eski yozuvlar uchun qoladi.
- Testlar: `student-telegram.int.test.ts` (ulanish → uzish → qayta ulanish), `student-link-takeover.int.test.ts`, `telegram-card.test.tsx`.

### ✅ T-556 · Davomat, baho va izoh bir roʻyxatda

- **Sabab (egasi, 2026-12-29):** «3 marta qayta qayta baholash?» — ustoz roʻyxatdan bir marta oʻtsin; izoh ism bosilganda yozilsin va botga borsin. Maketlar tasdiqlangan. **Talablar:** FR-ATT-1/2/6/7, FR-GRD-1/2, BR-30, BR-31, BR-31a, BR-31b, BR-33, BR-37, MT-02 · **Bajaruvchi:** Claude
- **Bajarildi:** ✓/✕ va yonida bitta baho (uy vazifasi), ism bosilsa — tayyor iboralar, erkin matn va kechikish daqiqasi; hammasi bitta «Saqlash» bilan. Ilgari qoʻyilgan «Faollik» bahosi ism tagida koʻrinadi. Baholash yoqilmagan guruhda ham izoh yoziladi. Xodim koʻrinishi (MS-13 → dars) ham shu ekran.
- **Topilgan kamchilik:** oldin izoh botga faqat «kelmadi/kechikdi» xabari ichida borardi, kelgan oʻquvchiniki — hech qachon. Endi `TeacherCommentAdded` hodisasi orqali bir marta boradi. Baza oʻzgarmadi (`grade_recorded` turi oldindan bor, ishlatilmasdi).
- Olib tashlandi: tur tanlagich, 0–5 tugmalari, qalam, kechikish oynasi, ishlatilmay qolgan alohida «Baholar» sahifasi.
- Testlar: `comment-notice.int.test.ts`, `lesson.test.tsx`, `comment-text.test.ts`, `attendance-row.test.tsx`; e2e `attendance.spec.ts`.

### ✅ T-555 · «Testlar» roʻyxati va test ichi yangi koʻrinishda

- **Sabab (egasi, 2026-12-29):** tasdiqlangan maket — ochiq test koʻk kartada, natija chiziqda, test ichida pastga sochilgan ishlar bitta qatorda. **Talablar:** FR-GRD-3, FR-TST-3…7, BR-53, MT-07, MT-14, MS-25 · **Bajaruvchi:** Claude
- **Bajarildi:** roʻyxatda boʻlimlar «Ball kiritilmagan» (qogʻoz test, birorta ball yoʻq), «Yuborilmagan» (onlayn qoralama yoki balli yozilib natijasi yuborilmagan qogʻoz test), «Tugagan»; xodimda guruh boʻyicha tanlash. Test ichida ikki asosiy son, toʻrt ish (kalit, savollar fayli, qogʻoz javob, tugatish) va uch boʻlim (Natijalar, Savollar, Kimga). Rasch chegaralari serverdan (BR-53).
- **Qaror:** tugatish, hozir boshlash va qayta ochish endi kichik tugma boʻlgani uchun bir marta soʻraladi: tugatilganda natija ota-onalarga ketadi va qaytarilmaydi. Chiziq rangi «Natijalar»dagi bilan bir xil chegarada (`RESULTS_TONES.tests`).
- Testlar: `test-list.test.ts`, `tests-home.test.tsx`, `online-results.test.tsx`, `online-rasch.test.tsx`, `teacher-online-test.test.tsx`.

### ✅ T-556 · Qogʻoz test ballarini kiritish yangi koʻrinishda

- **Sabab (egasi, 2026-12-29):** tasdiqlangan maket — ism, titul kodi va ball katagi bitta qatorda; kelmagan oʻquvchi bilinib tursin; saqlangach ota-onalarga yuborish. **Talablar:** FR-GRD-3, FR-GRD-4a, FR-GRD-6, BR-35, MT-08, MS-25 · **Bajaruvchi:** Claude
- **Bajarildi:** `GET /tests/:id/score-sheet` (`test.manage`, scope — `TestAccessService`): test kuni guruhda boʻlganlar, Excel shablonidagi bilan bir xil kod, davomat boʻyicha kelmaganlar (`AbsentStudentsService`). MT-08: bitta asosiy tugma (saqlash → ota-onalarga yuborish), Excel bitta tugma ostida (fayl tanlash, namuna), yuborilgach faqat koʻrish. Ustunlar xaritasi va eski import koʻrinishi olib tashlandi.
- **Qaror:** kod ustoz tomonidan berilmagan boʻlsa «Titul kodi» emas, «Raqami: LG-…» yoziladi (T-128). «Kelmagan» — test kuni shu guruhning belgilangan darslaridan birortasida ham boʻlmagan; bosilsa katak ochiladi. Davomat olinmagan boʻlsa hamma katak ochiq.
- Testlar: `score-sheet.int.test.ts`, `test-access.int.test.ts`, `teacher-test-scores.test.tsx`, `teacher-import-review.test.tsx`, `tests-map.test.ts`.

### ✅ T-557 · Ustoz tablari: Bugun, Davomat, Oʻquvchilar, Testlar, Yana

- **Sabab (egasi, 2026-12-29):** maketlar tasdiqlangan — har ish oʻz tabida, guruhlar «Oʻquvchilar» ichida. Davomat belgilari hamma sahifada dumaloq. **Talablar:** FR-ATT-1/5, FR-GRD-3, FR-SAL-4, BR-30, 11-ux §2, MT-01, MT-04, MT-11, MT-17, MT-18 · **Bajaruvchi:** Claude
- **Bajarildi:** hamma guruh oʻquvchisi bitta roʻyxatda (qidiruv, guruh, «Ulash»); «Davomat»da belgilanmay qolgan darslar; internetsiz saqlangan davomat ham belgilangan boʻlib koʻrinadi; oldingi oylar va guruhlar tushumi «Oyligim» ichida. Eski yoʻllar (`/groups`, `/schedule`, `/profile`, `/payroll/:id`) va botdagi havolalar ishlaydi. API, baza va ruxsatlar oʻzgarmadi.
- **Qaror:** 3 va undan koʻp dars kelmagan oʻquvchi sariq; «Belgilanmay qolgan» — oxirgi 3 kun, tahrirlash mumkinligini server aytadi (`canEdit`); kompyuterda yon menyu qoladi.
- Olib tashlandi: eski «Guruhlarim» va «Profil va oylik» sahifalari, «Bugun»dagi testlar bloki, ishlatilmay qolgan yordamchi funksiyalar.
- Testlar: `teacher-home-flow.test.tsx`, `teacher-day.test.ts`, `teacher-students.test.ts`, `phone-nav.test.ts`, `teacher-more-flow.test.tsx`; e2e `intro`, `oral`, `question-test`.

### ✅ T-560 · «Toʻlovlar» va bitta toʻlov oynasi

- **Sabab (egasi, 2026-12-29):** tasdiqlangan maket — roʻyxatda kim qaysi kungacha toʻlagani, «Toʻladi» oynasida hammasi bir joyda, kelgan kuni xato boʻlsa shu yerda tuzatiladi. **Talablar:** FR-PAY-2, BR-11, BR-12, BR-40, BR-51, MS-07 · **Bajaruvchi:** Claude
- **Bajarildi:** «Toʻlovlar» — oy, guruh, yigʻilgan summa, toʻlamagan (nega) va toʻlagan («31-dekabrgacha»); qidiruv shu sahifada (`/staff/pay/search` ham shuni ochadi). `PaySheet`: summa, usul, oy, muddat, toʻlagan va kelgan kun; toʻlagan oʻquvchida muddat, toʻlovlari, «Oldindan toʻlov olish». Hisob faqat serverdan, pul qoidalari oʻzgarmadi, migratsiya yoʻq.
- **Ikki marta yozilmaydi (BR-11):** kalit oʻquvchi boʻyicha, toʻlov oʻtguncha bitta — oyna yopilib ochilsa ham; javob yoʻqolsa summa joyida qoladi va qayta bosish oʻsha chekni qaytaradi; shu kalit bilan boshqa kun — 409.
- **Qaror:** «Boshqa» usuli yangi toʻlovda taklif qilinmaydi (ishlatilmagan), eski yozuvlarda koʻrinadi; qarz yoʻq boʻlsa summa boʻsh turadi; toʻlagan kun — oldingi oy boshidan bugungacha.
- Testlar: `group-pay-flow.test.tsx`, `pay.test.tsx`, `date-picker.test.tsx`; `group-payments.int.test.ts`, `payments.int.test.ts`.

### ✅ T-561 · Moliya, Qarzdorlar, Oyliklar, Hisobotlar yangi koʻrinishda

- **Sabab (egasi, 2026-12-29):** tasdiqlangan maketlar. **Talablar:** FR-FIN-2, FR-FIN-3, FR-PAY-7, BR-21, BR-22, 11-ux §2, MS-08, MS-19, MS-27…MS-30 · **Bajaruvchi:** Claude
- **Bajarildi:** Moliya — tushum va foyda bitta kartada, 4 tugma, qarzdorlar «Toʻladi» bilan (T-560 dagi oʻsha oyna), «Pul qanday tushdi», xarajatlar. Qarzdorlar — muddat boʻyicha soni bilan, botda bor/yoʻq alohida. Oyliklar — beriladigan jami, bosqichlar, «Qayta hisoblash» saqlandi. Hisobotlar — Prognozlar ichida (eski manzil ishlaydi).
- **«N kishiga eslatish»:** avval kimga va qanday matn borishi koʻrsatiladi; faqat botda bor va qarzi bor ota-onaga, kuniga bir marta (BR-21); mavjud matn va navbat. API: `GET/POST /billing/debtors/remind-preview|remind`, `bucketCounts`, `payerCount`. Migratsiya yoʻq, pul qoidalari oʻzgarmadi.
- **Kompyuter (egasi, 2026-12-30, 4025; ≥ 900 px):** sahifa kodi bitta, telefon koʻrinishi oʻzgarmagan. Ikki ustun sahifaning oʻz kengligiga qarab (`Pair`). Qarzdorlar, Toʻlovlar tarixi, Hisobotlar — tanlanmaguncha butun kenglikda, tanlansa roʻyxat + tafsilot yonma-yon (`Split.wide`); yon menyuda kelgan boʻlim belgilanadi (`sidePath`). Kompyuterda qarzdor qatori kartani ochadi, bitta eslatma — qoʻngʻiroqcha. Oynalar oʻrtada, Tab/Esc ishlaydi.
- **Qaror:** qarzdorlar Moliyada faqat joriy oyda (qarz — bugungi holat); foyda manfiy boʻlsa «zarar» soʻzi bilan; foizlar yigʻindisi doim 100.
- Testlar: `money-flow.test.tsx`, `debtors.test.tsx`, `payroll.test.tsx`, `reports.test.tsx`, `share.test.ts`, `share-card.test.tsx`; `bulk-reminders.int.test.ts`.

### ✅ T-568 · Kimga qanday xabar boradi va Sozlamalar menyusi

- **Sabab (egasi, 2026-12-29):** «har bitta oʻquvchi uchun qanday xabar borishini alohida belgilab chiqmaydi, buni umumiy boʻlim qilib qoʻshish kerak»; «hech narsa butunlay oʻchmaydi, faqat arxivga». Maketlar tasdiqlangan. **Talablar:** FR-RPT-1/2/4, FR-SYS-1, FR-STU-6, BR-54, MS-32, MS-32d · **Bajaruvchi:** Claude
- **Bajarildi:** markaz boʻyicha bitta sozlama (`settings.notices`, `PATCH /settings`), `NotificationsService.notify` har yuborishda kimga ekanini (`audience`) talab qiladi va shu qoidaga qaraydi; haftalik hisobot kuni bitta. «Sozlamalar» maʼnosi boʻyicha uch boʻlim, xavflisi pastda. Kompyuterda ikki ustun.
- **Olib tashlandi:** oʻquvchi va ota-onaning shaxsiy xabar sozlamalari (`/notifications/preferences`, `/guardian/notification-settings` va ekranlari; jadvallar qoladi), oʻquvchi kartasidagi «Butunlay oʻchirish» tugmasi (maʼlumotga tegilmadi).
- **Qaror:** Q-150. Testlar: `notice-settings.int.test.ts`, `notice-rules.test.ts`, `notices.test.tsx`, `debtors.int.test.ts`, `payments.int.test.ts`.

### ✅ T-565 · Pastki qism bir xil: «Asosiy» va tugma yoki menyu

- **Sabab (egasi, 2026-12-29):** ichki sahifada Telegramning pastki tugmasi menyuni yopib qoʻyardi, ‹ belgisini bilmagan odam sahifadan chiqa olmasdi: «ortga tugmasini topib olaman, lekin … uni oddiy odamlar ishlatadi». **Talablar:** 11-ux §2, §4.1, FR-PAY-2, FR-RPT-5 · **Bajaruvchi:** Claude
- **Bajarildi:** hamma rolda bitta qoida. Asosiy tugmasi bor sahifada pastda «Asosiy» (20%) va tugma (80%), tugmasi yoʻq sahifada menyu — ota-ona va oʻquvchida ham. Tugma endi ilovaniki (`ActionBar`), sahifalar oldingidek `useMainButton` / `useSecondaryButton` chaqiradi. Saqlanmagan maʼlumot boʻlsa, chiqishdan oldin soʻraladi. Kompyuterda yon menyu, tugma mazmun ustunining pastida.
- **Qaror:** ota-ona menyusi — Asosiy, Natijalar, Toʻlovlar (`billing.view`), Koʻproq. Ochiq suhbatda va test ishlayotganda «Asosiy» yoʻq (adashib chiqib ketmasin). Kompyuterda «AI yordamchi» faqat unga ruxsati borlarga koʻrinadi.
- Testlar: `action-bar.test.tsx`, `controls.test.tsx`, `bottom-nav.test.ts`, `bottom-nav-flow.test.tsx`, `phone-nav.test.ts`; e2e yordamchisi (`telegram.ts`) endi sahifadagi tugmani bosadi.

### ✅ T-566 · Dars davomatida sana tanlash

- **Talab:** FR-ATT-1/4/6, BR-30 (egasi, 2026-12-29; maket — `davomat-sana`). MT-02, hamma rolda bir xil.
- Sarlavha tagida sana qatori: ‹ › shu guruhning oldingi/keyingi darsiga olib boradi, sana bosilsa — kalendar (dars kunlari belgilangan, davomati olinmagani qizil). Bir kunda ikki dars boʻlsa, ikkalasiga vaqti bilan oʻtiladi. Bekor qilingan va keyingi kunlardagi darslar tanlanmaydi; bugungi dars boshlanmagan boʻlsa ham tanlanadi (bugunga qaytish uchun).
- Roʻyxat: `GET /attendance/groups/:groupId/days` (`attendance.mark`; koʻrinish doirasi dars davomati bilan bir xil, oʻrinbosar — faqat oʻz darsi).
- Saqlanmagan belgi boʻlsa, kun almashishidan oldin soʻraladi. Kunlar tarixga yozilmaydi: «Orqaga» avvalgi sahifaga qaytaradi. Yangi kun toʻliq kelguncha eskisi turadi — sahifa sakramaydi.
- «Oʻzgartirish sababi» katagi oʻrniga — «Saqlash» ustida bitta qator; faqat avval saqlangan oʻtgan kun oʻzgarganda. Kim va qachon oʻzgartirgani audit'ga avvalgidek yoziladi. BR-30 muddatlari va xabar qoidalari oʻzgarmagan.
- Pastki menyu va «Saqlash» orqasidan roʻyxat koʻrinmaydi (`TabBar`, `SaveBar`).
- **Tekshirildi:** `group-days.int.test.ts`, `lesson-days.test.ts`, `lesson-days-flow.test.tsx`, `lesson.test.tsx`; WebKit 375/390/393/430, Chromium 320/360/412/1024/1280.

### ✅ T-567 · Direktor va administrator «Davomat» sahifasi yangi koʻrinishda

- **Talab:** FR-ATT-4/5 (egasi, 2026-12-29; maket — `davomat-kuni`). MS-13; boʻlaklari ustozning «Davomat»i (MT-17) bilan umumiy: `DayStrip`, `HomeLessons`, `RowButton`.
- Tepada hafta qatori (nuqta — darslar soni), koʻk kartada nechta darsda olingani va shu oy davomati. Dars qatorida «Belgilash» (tugagan va ketayotgan), «9/11 keldi» yoki «Keyinroq».
- «Belgilanmay qolgan» — bugungi koʻrinishda, yangisidan eskisiga, oxirgi 5 tasi; koʻproq boʻlsa «Hammasi». «Kelmaganlar» — dumaloq belgi (✕, K, S) va sababi bilan.
- Eski kunlar: sana bosilsa kalendar (dars bor kunlar, belgilanmagani qizil) — oldingi sana tanlash oʻrniga. Guruh chiplari olib tashlandi: maketda yoʻq, bir guruhning kunlari dars ichidagi sana qatorida (T-566).
- «Oylik» — `/results/overview`, joriy oy, guruhlar kesimida.
- **Tekshirildi:** `attendance-day.test.ts`, `staff-attendance-flow.test.tsx`; WebKit 375/390/393/430, Chromium 320/360/412/1024/1280.

### ✅ T-574 · «Oʻquvchilar» roʻyxati yangi koʻrinishda

- Kodda va PR #411 da T-566 deb yozilgan (raqam «Dars davomatida sana tanlash» bilan toʻqnashgan).
- **Sabab (egasi, 2026-12-29):** maketi tasdiqlangan — bir qarashda kim qarzdor, kimning ota-onasi ulanmagan koʻrinsin, rangli yorliqlar kamaysin. **Talablar:** FR-STU-5, MS-04, 11-ux §4 · **Bajaruvchi:** Claude
- **Bajarildi:** «+ Yangi»; bitta qidiruv (ism, kod, telefon — ikkinchi ota-onaniki ham); guruh tugmalari; «Qarzdor», «Ota-onasiz», «Guruhsiz» sonlari bilan; qatorda guruh, eng muhim gap va oʻngda qarz yoki «Ulash». Arxiv, fan va saralash — filtr belgisi ichida. «Orqaga» bosilsa tanlov va joy saqlanadi. API, baza va ruxsatlar oʻzgarmadi.
- **Qaror:** roʻyxat toʻliq yuklanib, qurilmaning oʻzida ajratiladi — sonlar roʻyxatga doim mos; qarz «Qarzdorlar» bilan bir manbadan. «Ota-onasiz» — botda ota-onasi yoʻq (eski filtr maʼnosi). Qarzi bor oʻquvchida «Ulash» oʻrnida qarz turadi, «Ota-onasiz» tanlansa — hammasida «Ulash». Arxivga oʻtilsa boshqa tanlovlar tozalanadi.
- Umumiy: `BottomSheet` va `ActionSheet` `body`da chiziladi (yonma-yon koʻrinishda oʻng panel ustiga chiqib qolardi); «Orqaga» avval ochiq oynani yopadi.
- Testlar: `student-roster.test.ts`, `student-list.test.tsx`, `student-list-flow.test.tsx`, `controls.test.tsx`.

### ✅ T-573 · Tayyor sahifalar kompyuter oʻlchamida

- **Sabab (egasi, 2026-12-30):** «har bir page ni birdan kompyuter size da ham chiroyli chiqadigan qilib yarataverda». 1280 px da roʻyxatlar bir ustunda choʻzilib, nom va qiymat orasi 900 px gacha uzoqlashardi. **Talablar:** 11-ux §4.11 · **Bajaruvchi:** Claude
- **Bajarildi:** direktor «Bugun», «Yana», «Boshqa imkoniyatlar», oʻquvchi kartasi (uch boʻlagi), «Testlar», test ichi, ball kiritish, dars davomati; ustozning Bugun, Davomat, Oʻquvchilar, oʻquvchi sahifasi, Yana, Oyligim. «Testlar», ustozning «Oʻquvchilar»i va «Davomat»i — roʻyxat + tafsilot. Telefon koʻrinishi oʻzgarmadi, API va ruxsatlar ham.
- **Qaror:** ustozning yon menyusi telefondagi «Yana» bilan bir xil boʻldi (rangli ikonkalar, «Eʼlon yuborish»). «Testlar»dan ochilgan qogʻoz test «Testlar» yonida ochiladi, guruhdan ochilgani — guruhlar yonida. Direktorning kunlik «Davomat» sahifasi T-566 ishida, bu yerda tegilmadi.
- Testlar: `split-view.test.tsx`, `teacher-home-flow.test.tsx`, `teacher-test-scores.test.tsx`, `action-sheet.test.tsx`, `new-look.test.tsx`.

### ✅ T-569 · «Dars jadvali» va «Natijalar» yangi koʻrinishda

- **Sabab (egasi, 2026-12-29):** maketlari tasdiqlangan (`jadval`, `natijalar`). **Talablar:** FR-ORG-5/6, FR-RPT-5, BR-5, MS-22, MR-01, 11-ux §4 · **Bajaruvchi:** Claude
- **Jadval:** hafta almashtirgich sarlavha yonida, «+ Qoʻshimcha» kun ustida, qatorda guruh rangi va «Hozir». Dars bosilsa — oynada davomat, koʻchirish, oʻrniga ustoz, bekor qilish (qoplash va qaytarish ham), baho va guruh. Kompyuterda dars sahifasi va shakllari jadval yonida. Tanlangan kun «Orqaga»da saqlanadi.
- **Bekor qilishda xabar (Q-151):** kimga va qanday xabar borishi bekor qilishdan oldin koʻrinadi, «Hech kimga» tanlansa bormaydi. Xabar — mavjud guruh eʼloni (`POST /announcements`), API va baza oʻzgarmadi.
- **Natijalar:** uch halqa, «Eʼtibor kerak», guruh/ustoz/kurs chiziqlari davomat boʻyicha, fayl — sahifa ichidagi tugma. Sonlar oʻsha soʻrovdan. Ustozniki ham shu koʻrinishda (`TeacherOverviewView` olib tashlandi), kesimsiz.
- Testlar: `calendar-flow.test.tsx`, `calendar-week.test.tsx`, `lessons.test.tsx`, `results.test.tsx`, `teacher-overview.test.tsx`, `group-tones.test.ts`.

### ✅ T-570 · «Guruhlar» va guruh ichi yangi koʻrinishda

- **Sabab (egasi, 2026-12-29):** maketlari tasdiqlangan (`guruhlar`, `guruh`). **Talablar:** FR-ORG-3/4/7, FR-STU-7, MS-12, MS-12a, MS-20, MS-25, 11-ux §4 · **Qaror:** Q-152 · **Bogʻliq:** T-558 (QR), T-569 · **Bajaruvchi:** Claude
- **Roʻyxat:** «+ Yangi» sarlavhada, qatorda guruh belgisi (jadvaldagi rangda), vaqti, ustozi va «11/16»; nomi boʻyicha tartibda (9-A, keyin 10-B). Yigʻilayotgan guruh alohida: nima yetishmasligi va «Sozlash».
- **Guruh ichi:** bugungi dars kartasi (davomat shu yerdan belgilanadi), toʻrt ish — «Taklif va QR», «Eʼlon» (shu guruh tanlangan), «Natijalar PDF», «Oylik davomat»; boʻlimlar — «Oʻquvchilar», «Testlar», «Sozlash» (manzilda `?tab=`, «Orqaga»da saqlanadi).
- «Oʻquvchilar»: shu oy davomati, uyga vazifa va test («Natijalar»dagi shu guruh qatori), «Qarzdor» / «Koʻp qoldirgan», qatorda eng muhim gap va qarz. «Sozlash»: jadval, ustoz, baholash, tahrir, maʼlumotlar, ustozlar, yaqin darslar, guruh holati.
- API va baza oʻzgarmadi; ruxsatlar avvalgidek, ruxsati yoʻq ish koʻrinmaydi va soʻralmaydi.
- Testlar: `group-flow.test.tsx`, `groups.test.tsx`, `group-list.test.ts`.

### ✅ T-554 · Titul kodi oʻzi beriladi

- **Sabab (egasi, 2026-12-29):** «oʻquvchi kiritilganda u uchun tizim avtomatik titul kod taklif qilsin, oʻzgartirmasa oʻsha qoladi». **Talablar:** FR-GRD-4a, FR-STU-1/3, MS-04a, MS-05, MT-06 · **Qaror:** Q-146 (Q-92 yumshatildi) · **Bajaruvchi:** Claude
- **Bajarildi:** guruhga yozilganda (forma, qabul soʻrovi, lid, koʻchirish) asosiy ustozning boʻsh kodi shu tranzaksiyada beriladi, ustoz boʻyicha qulf bilan — ikki kishi bir vaqtda qoʻshsa ham takror yoʻq; bor kod oʻzgarmaydi. `GET teacher-codes/suggestion`, `GET/PUT students/:id/teacher-codes`; 409 `STUDENT_CODE_TAKEN` da kimniki va boʻsh kod. Guruh ustozi almashsa — `GroupMainTeacherAssigned`; `students.teacher-codes` soatlik ishi kodi yoʻq qolganlarni toʻldiradi. «Yangi oʻquvchi» formasi tasdiqlangan maketda: guruh tugmachalari, tayyor kod, sana bir qatorda, toʻlov ikki katakda. Migratsiya yoʻq.
- Testlar: `teacher-codes.policy.test.ts`, `teacher-codes-auto.int.test.ts`, `teacher-codes.int.test.ts`, `titul-code-flow.test.tsx`, `new-student.test.tsx`.

### ✅ T-558 · QR va taklif havolalari

- **Sabab (egasi, 2026-12-29):** «QR imkoniyatlarini ham bunga toʻliq koʻchirib ol» (Ona tili va Ustoz platformasidagidek). **Talablar:** FR-STU-7, FR-AUTH-1, MS-04a, MS-05, MS-12, MT-05, MT-06 · **Qaror:** Q-147 · **Bogʻliq:** T-222, T-229, T-554 · **Bajaruvchi:** Claude
- **Bajarildi — baza:** `join_invites` (0071, faqat yangi jadval).
- **Bajarildi — server va bot:** `POST students/:id/self-invite`, `GET/POST/DELETE groups/:groupId/invite`, `POST invite-sheets/send` (PDF bot chatiga), ichki `join-invite/peek`; bot `st_` va `g_` havolalari; «Ota-onangizni ulang» xabarida QR. Mavjud ota-ona havolasi (`gi_`) va varaqlari shu tizimga qoʻshildi, ikkinchi yoʻl yoʻq.
- **Bajarildi — ekranlar:** bitta umumiy panel (QR, kattalashtirish, yuborish, nusxa): oʻquvchi qoʻshilgach, oʻquvchi kartasi, guruh (xodim va ustoz), xodim qoʻshilganda va kartasida, oʻquvchining oʻz ota-onasi, bogʻlanish soʻrovlari, web panel kirish sahifasi.
- **Bajarildi — kompyuter kengligi (egasi, 2026-12-30, «har bir page kompyuter size da ham chiroyli»):** «Yangi oʻquvchi», QR va taklif oynalari, titul kodi, «Yangi oʻquvchilar» 900 px dan kengda yonma-yon ustunlarda; oynalar oʻrtada, sichqoncha va klaviatura bilan ishlaydi. Bitta sahifa kodi, telefon koʻrinishi oʻzgarmagan.
- **Yangi paket:** `qrcode` 1.5.4 (`ui-core`, bot) — web panelda bor edi, umumiy joyga koʻchdi.
- Testlar: `join-invites.int.test.ts`, `join-invite.test.ts`, `invite.test.tsx`, `invite-places.test.ts` (havola bor joyda QR borligini tekshiradi), `qr.test.ts`, `dialog-keys.test.tsx`.

### ✅ T-564 · Oʻquvchi va ota-ona sahifalari yangi koʻrinishda

- **Sabab (egasi, 2026-12-29):** maketlar tasdiqlangan — oʻquvchida toʻrt sahifa, ota-onada bitta bosh sahifa. **Talablar:** FR-GRD-5, FR-TST-3, FR-PAY-3/7, FR-ATT-7, BR-20, BR-52, Q-42, Q-139, M-STU-01…06, MG-01…06, MG-10 · **Bajaruvchi:** Claude
- **Oʻquvchi:** «Bugun»da koʻk kartada dars, uchta ish, bugungi darslar, ochiq testlar va oʻz natijasi; «Testlar»da filtr va oldingi testlar (qogʻozlari ham); «Natijalarim»da oy davomati dumaloq belgilarda (kun bosilsa — bahosi) va bitta chiziqli grafik; «Profil»da ota-onani QR bilan ulash va markaz bilan bogʻlanish.
- **Ota-ona:** bitta bosh sahifa (pastki menyusi — T-565): bugungi dars va davomati, qarz bir marta «Toʻlash» yonida, toʻrt ish, oy davomati, baholari, test, ustoz izohi, toʻlovlari. «Natijalar» va «Toʻlash» ham yangi; «Jadval» ochildi. Oʻrin (reyting) yoʻq. Chek majburiy, izoh ixtiyoriy; «Yuborish» — asosiy tugma (`useMainButton`). Kompyuterda «Toʻlovlar» va chek yonma-yon.
- **Olib tashlandi:** «Koʻproq» sahifasi (`/more` → bosh sahifa) va farzand boʻyicha xabar sozlamalari (`/notifications` → `/settings`; server qismiga tegilmadi — umumiy sozlama alohida vazifada), eski bosh sahifa va grafik.
- **Kompyuterda (≥ 900 px):** boʻlimlar ikki ustunda, mazmun choʻzilmaydi (11-ux §4.11), bosiladigan joylarda hover; telefon koʻrinishi va tartibi oʻzgarmagan (`DeskColumns`, `ResultsGrid`).
- **Umumiy qismlar:** `useFamilySchedule` va `FamilySchedule` (jadval), `AttendanceSection` va `ChartSection`, `LineChart`, `CenterContactRow`.
- **Qaror:** sonlar eski ekrandagi bilan bir xil (`childCharts`); grafik oʻrtachasi — hamma bahodan, shuning uchun yorligʻi «Oʻrtacha, 25 ta baho»; bu oy dars boʻlmagan boʻlsa — oxirgi dars boʻlgan oy.
- Ota-onani ulash oynasi — T-558 dagi umumiy QR oynasi (`OwnGuardianSheet`).
- API, baza va ruxsatlar oʻzgarmadi.
- Testlar: `student-screens.test.tsx`, `student-tests.test.ts`, `child-charts.test.ts`, `family-lessons.test.ts`, `line-chart.test.tsx`, `child-home.test.ts`, `screens/guardian/home.test.tsx`, `guardian-routes.test.tsx`; e2e `absence`, `question-test`, `tests-hub`.

### ✅ T-575 · Yozishmaga biriktirilgan fayl uchun ustun

- Kodda va PR larda T-560 deb yozilgan (raqam toʻlov vazifalari bilan toʻqnashgan).
- **Sabab (egasi, 2026-12-29):** Xabarlar Ustoz platformasidagidek (T-576, T-577), yozish qatorida 📎 bor. **Talablar:** FR-MSG-1, FR-MSG-2, BR-47 · **Bajaruvchi:** Claude
- **Bajarildi:** `chat_messages.file_id`, `file_name` (faqat qoʻshuvchi migratsiya); matn, Telegram fayli yoki ilovadan yuklangan fayl — kamida bittasi shart. Oldingi kod bilan mos.

### ✅ T-576 · Xabarlar: odamlar roʻyxati, bir nechtasiga yozish, fayl (server)

- Kodda va PR larda T-561 deb yozilgan (raqam toʻlov vazifalari bilan toʻqnashgan).
- **Sabab (egasi, 2026-12-29):** «ustozplatform bilan 1ga1 qil» — roʻyxatda botga kirgan har kim, filtr, yetkazilgan belgisi, 📎. **Talablar:** FR-MSG-1…5, BR-47, Q-148 · **Bogʻliqlik:** T-575 · **Bajaruvchi:** Claude
- **Bajarildi:** `GET /chat/inbox` (odam, guruh, teg, oxirgi xabar, yetgani), `POST /chat/messages` (tanlanganlarga), yuborishda `key` (takrorsiz) va `fileId`; `GET /chat/me` bot xabarlari va eʼlonlar bilan, ota-onaga oʻrin qatorisiz; `GET /chat/threads` eski klient uchun oʻzgarmagan.
- Testlar: `chat-roster.int.test.ts`, `people/tags.test.ts`.

### ✅ T-577 · Xabarlar: Ustoz platformasidagi koʻrinish

- Kodda va PR larda T-562 deb yozilgan (raqam toʻlov vazifalari bilan toʻqnashgan).
- **Sabab (egasi, 2026-12-29):** «ustozplatform bilan 1ga1 qil». **Talablar:** FR-MSG-1…5, BR-47, 11-ux §8, MS-37/38, MG-12, M-STU-05 · **Bogʻliqlik:** T-576 · **Bajaruvchi:** Claude
- **Bajarildi:** roʻyxat, papkalar, qidiruv, filtr, yangi chat, bir nechtasiga yozish, suhbat, yozish qatori; ota-ona va oʻquvchining oʻz yozishmasi ham. LG dagi imkoniyatlar qoldi: «Yetib bormagan» papkasi, «Javob shart emas», qoʻngʻiroq, oʻquvchi sahifasi. Pastki menyu — LG niki. Alohida `/staff/chat/new` sahifasi oʻrniga oyna.
- **Kompyuter (egasi, 2026-12-30):** «har bir page ni birdan kompyuter size da ham chiroyli chiqadigan qilib yarataverda» — bitta sahifa kodi, farqi `desk.css` va `kit/keys.ts` da. Umumiy qobiq (yon menyu, yuqori panel) — T-573 da.
- **Qaror:** «Oʻqilmagan» — javob kutayotganlar (ochish bilan yoʻqolmaydi, Q-148). LG da maʼlumoti yoʻqlar koʻrsatilmaydi: Telegram rasmi va @username, «Soʻrovlar»/«Yangi» papkalari, suhbat ichidagi «test topshirdi / botga kirdi» qatorlari.
- Testlar: `chat.test.tsx`, `desk.test.tsx`, `inbox-model.test.ts`, `use-draft.test.tsx`; e2e `chat.spec.ts`.

### ✅ T-578 · Tugmali sahifada menyu chiqmasin: tekshiruv va toʻlov sahifasi

- **Sabab (egasi, 2026-12-30):** «Yangi oʻquvchi»da menyu ham, tugma ham bor edi. **Talablar:** 11-ux §4.1, FR-PAY-2 · **Bogʻliqlik:** T-565 · **Bajaruvchi:** Claude
- **Bajarildi:** hamma rolda hamma sahifa telefon va kompyuterda aylanib chiqildi. «Yangi oʻquvchi» — «Asosiy» va «Qoʻshish», yozilgani boʻlsa avval soʻraladi (guruh tanlangach soʻramay chiqib ketardi — tuzatildi). Alohida ochiladigan toʻlov sahifasida tugma mazmun ichida qolgan edi — endi pastda, «Asosiy» yonida (`PanelButton`, `PanelPage`); oynada — oldingidek mazmun ostida.
- Testlar: `titul-code-flow.test.tsx`, `group-pay-flow.test.tsx`.

### ✅ T-579 · Ota-onaga «oʻrtacha baho: 0» ketmasin

- **Sabab (egasi, 2026-12-30):** haftalik xulosada «Oʻrtacha baho: 0» ketgan (haftada bitta, qiymati 0 boʻlgan uy vazifasi). **Talablar:** FR-RPT-2, FR-RPT-3 · **Bajaruvchi:** Claude
- **Bajarildi:** maʼlumoti yoʻq qator (uy vazifasi/faollik oʻrtachasi yoʻq yoki 0, dars yoʻq, test yoʻq) haftalik va oylik xabarda hamda PDF'da chiqmaydi; ilovada oʻrtacha va oxirgi baho 0 oʻrniga «—». Bazadagi baholar, reyting va xodim sahifalari oʻzgarmagan.

### ✅ T-580 · Botdan ketadigan hamma xabar koʻrib chiqildi, aniq xatolar tuzatildi

- **Sabab (egasi, 2026-12-30):** «Telegramdan kelayotgan xabarlarni har birini koʻrib chiq». **Talablar:** BR-13, BR-31, FR-RPT-2, FR-RPT-3, FR-ATT-5 · **Bogʻliqlik:** T-579 · **Bajaruvchi:** Claude
- **Hisobotlar:** muddati kelmagan toʻlov «Qarzdorlik» emas — summa va «… gacha»; oylikda oy nomi, «11/12 dars», hamma test; maʼlumoti yoʻq farzand uchun oylik ketmaydi; matndagi xom havola olib tashlandi (tugma bor); PDF — sana dd.mm.yyyy, test va savol-javob qatorlari, uzun izoh boʻlinadi.
- **Davomat:** tuzatish sarlavhasi bitta («Davomat tuzatildi»), oʻylab topilgan 15/0 daqiqa yoʻq, xom sana va «guruh guruh» yoʻq; kechagi dars — «kecha».
- **Toʻlov cheki:** tasdiq va radda kim uchun, qancha; radda qayta yuborish yoʻli.
- **Kimga:** test natijasi va ball oʻzgarishi «Xabar oladi» oʻchirilgan ota-onaga bormaydi. Xodim xabarlaridagi tugma kerakli ekranni ochadi (davomat, cheklar, ulanish soʻrovlari).
- **Bot:** boʻsh «Sabab:», xom `<i>`/`&amp;` yoʻq; «-ga/-ka» xatosi yoʻq; kunlik xulosada «—» qatori chiqmaydi.
- Testlar: `notification.policy.test.ts`, `parent-digest-text.test.ts`, `reports.int.test.ts`, `submissions.int.test.ts`, `test-publish.int.test.ts`, `attempts-regrade.int.test.ts`, `typed-phone.test.ts`.

### ✅ T-581 · QR varaq botga rasm boʻlib keladi

- **Sabab (egasi, 2026-12-30):** «qr varoqni file va uni yuklab olish … gʻalati emasmi?» — taklif tasdiqlandi. **Talablar:** F-01, T-558 · **Bajaruvchi:** Claude
- **Qilindi:** bitta QR (oʻquvchi, ota-ona, guruh) — PNG rasm, tagida qisqa yozuv; koʻp kartali varaq — PDF, «9-A matematika, QR kartalar.pdf». Ruxsat, muddat va bir martalik qoidalar oʻzgarmadi.

### ✅ T-582 · Qogʻoz test bali kasri bilan saqlanadi

- **Sabab (egasi, 2026-12-30):** DTM ballari kasrli; Exceldagi 56,5 jimgina 56 boʻlib saqlanardi, qoʻlda esa yozib boʻlmasdi. **Talablar:** FR-GRD-3, FR-GRD-4, BR-34, BR-41 · **Bajaruvchi:** Claude
- **Bajarildi:** «56,5» va «56.5» (boʻlim bali ham) aynan saqlanadi va ball kiritish, natijalar, oʻquvchi, ota-ona, bot xabari, PDF, Excelda aynan koʻrinadi; foiz va oʻrtacha ham aniq balldan. Baza oʻzgarmadi: `test_results.score_milli` bor edi, qogʻoz test uni yozmasdi.
- Testlar: `paper-score-exact.int.test.ts`, `tests.test.ts` (contracts), `score.test.ts`, `teacher-test-scores.test.tsx`.

### ✅ T-583 · Test ballari ustozning oʻz Excel faylidan

- **Sabab (egasi, 2026-12-30):** «Test natijasini excel tashasak boʻladimi» — fayl faqat namunadagidek boʻlsa oʻqilardi, birinchi ustun doim kod deb olinardi. **Talablar:** FR-GRD-4, FR-GRD-4a, BR-34, BR-35 · **Bogʻliqlik:** T-582 · **Qaror:** Q-153 · **Bajaruvchi:** Claude
- **Bajarildi:** `score-file/` (`readScoreFile`) — sarlavha istalgan qatorda (ikki qavatli ham), ortiqcha va almashgan ustunlar, familiya/ism alohida, kirill, formula, bir nechta varaq, sarlavhasiz jadval, titul skaneri eksporti («Reports»). Tartib raqami kod deb olinmaydi. Ustun aniq boʻlmasa — `TEST_FILE_…` (400) tushunarli matn bilan. Bot orqali yuborilgan fayl ham shu funksiyadan foydalanadi.
- **Koʻrib chiqish:** sahifa oʻzgarmagan, yozuvlar aniqroq: nega soʻralyapti (kod zid / boshqa guruhda), nega saqlanmaydi (arxivda, boshqa guruhda, ikki marta…) va fayldagi ball; fayldagi sana test sanasidan farq qilsa — aytiladi.
- Testlar: `student-match.test.ts`, `read.test.ts`, `test-import.int.test.ts`, `tests-map.test.ts`.

### ✅ T-584 · Moliya, administrator koʻrinishi: qarz kartasi va ixcham qarzdor qatori

- **Sabab (egasi, 2026-12-30):** administrator Moliyasini telefonda koʻrib chiqish; maket tasdiqlandi. **Talablar:** FR-FIN-3, MS-08, MS-27 · **Bajaruvchi:** Claude
- **Qilindi:** `finance.view` yoʻq xodimda koʻk karta (jami qarz, nechta kishi) va 6 tagacha qarzdor (direktorda 3); qarzdor qatori ikki qatorli — Moliya va Qarzdorlarda bir xil; 3 va 5 ta tezkor tugma tor telefonda ham boʻsh katak qoldirmaydi; koʻk kartadagi katta son tor telefonda qirqilmaydi.

### ✅ T-585 · Ota-onaga toʻlov eslatmasi: matn, chek tekshiruvda, 4 hafta

- **Sabab (egasi, 2026-12-30, uch savolga «Ha»):** muddati kelmagan toʻlov «toʻlanmagan» deyilardi; chek yuborgan ota-onaga ham eslatma borardi; eslatma cheksiz takrorlanardi. **Talablar:** BR-21, BR-9, FR-PAY-7 · **Bajaruvchi:** Claude
- **Bajarildi:** matn muddatga qarab ikki xil (bir nechta hisobda alohida summa va muddat), qoʻlda va «Boradigan xabar»da ham; cheki tekshiruvdagiga avtomatik eslatma kutadi, qoʻlda «cheki tekshiruvda» koʻrinadi; 28-kundan ota-onaga emas, direktorga bitta roʻyxat (`debt-calls.service.ts`). Migratsiya yoʻq: `payment_reminders.type = call_director`.
- Testlar: `billing-reminder.test.ts`, `debt-calls.int.test.ts`.

### ✅ T-586 · Xodim Excel faylni botga tashlasa, natijalar oʻzi yoziladi va baholanadi (Rasch ham)

- **Sabab (egasi, 2026-12-30):** «botga shunday faylni yuborsa, oʻzi avtomatik natijalarni aniqlab yozib qoʻyadi, baholab beradi, Rasch boʻyicha ham». **Talablar:** FR-GRD-4, FR-TST-6, BR-34, BR-35, BR-53 · **Bogʻliqlik:** T-583 · **Qaror:** Q-154 · **Bajaruvchi:** Claude
- **Bajarildi:** `score-file/questions/` — savolli fayllar (skaner eksporti, har variantning oʻz kaliti, kalit qatori yoki varagʻi, bitta katakdagi javoblar). `tests/excel/` — qoralama → koʻrib chiqish → saqlash (`GET/PATCH /tests/excel/:id`, `POST …/confirm`); bot — `test-excel/` va `apps/bot/src/test-excel.ts`. Savolli fayl `mode = online`, `settings.paper` li test boʻlib yoziladi — baholash, Rasch va savollar tahlili onlayn testniki; onlayn ochilmaydi va oʻzi eʼlon qilinmaydi. Migratsiya yoʻq.
- **Ilova:** MT-08 `/tests/import/:id` (botdagi «Ilovada koʻrish», `imp_`), Exceldan kelgan test sahifasi; «Excel fayldan yuklash» va qogʻoz javoblari ham shu turlarni tushunadi. PDF/Excel jadvalda toʻgʻri javob, Rasch bali va daraja ustunlari.
- Testlar: `questions.test.ts`, `variants.test.ts`, `excel-import.int.test.ts`, `test-excel-bot.int.test.ts`, `test-excel.test.ts` (bot), `teacher-excel-import.test.tsx`.

### ✅ T-587 · Bot xabarlari: tungi qoida, chek va bekor xabari, ustoz izohi

- **Sabab (egasi, 2026-12-30, «Ha, hammasini»):** bot xabarlari tekshiruvidagi 5, 6, 7, 8, 10, 11, 12, 13-savollar. **Talablar:** FR-RPT-2, FR-RPT-3, FR-ATT-5, FR-PAY-2, BR-16, BR-31c · **Bajaruvchi:** Claude
- **Bajarildi:** maʼlumotsiz haftalik xulosa yuborilmaydi; oylik hisobot va PDF'da oxirgi ochiq ustoz izohi, toʻlov yoʻq; chek ota-ona ulanmagan boʻlsa oʻquvchiga; bekor qilinganda uzr xabari (ketmagan chek qaytarib olinadi, darhol qayta kiritilsa — bitta «toʻgʻrilandi»); test natijasi va eʼlon tunda 08:00 gacha kutadi, chek/javob/«Yangi oʻquvchi» kartasi ovozsiz; «Begona» rad xabari; 2 soatlik ogohlantirish dars ustozining oʻziga bormaydi. Migratsiya yoʻq (`notifications.payload.night/sendAt`).
- Testlar: `payment-receipts.int.test.ts`, `night.test.ts`, `night.int.test.ts`, `join-rejected.int.test.ts`, `unmarked-escalation.int.test.ts`, `reports.int.test.ts`, `telegram.sender.int.test.ts`.

### ✅ T-588 · Excel natijalari sahifasining yangi koʻrinishi va «Shu bolami?» javobini eslab qolish

- **Sabab (egasi, 2026-12-30):** «Tasdiqlash kerak» tushunarsiz; bir xil savol har faylda qayta berilmasin. **Talablar:** FR-GRD-4, BR-35 · **Bogʻliqlik:** T-586 · **Bajaruvchi:** Claude
- **Bajarildi:** koʻk karta (tayyor / aniqlash kerak yoki oʻrtacha ball / saqlanmaydi), fayl qatori va «Almashtirish» (`POST /tests/excel/:id/replace`), «Shu bolami?», natijalar ball boʻyicha. Migratsiya 0073 (`excel_name_matches`, faqat qoʻshadi), `POST /tests/excel/forget`. Nom, sana, guruh «Oʻzgartirish» ostida.
- **Cheklov:** saqlab boʻlingan ballni boshqa oʻquvchiga koʻchirish bu vazifaga kirmaydi.
- Testlar: `name-memory.int.test.ts`, `tests-map.test.ts`, `teacher-excel-import.test.tsx`.

### ✅ T-589 · Kompyuter koʻrinishi, 1-qism: umumiy jadval, Qarzdorlar, Oʻquvchilar, Toʻlovlar tarixi

- **Sabab (egasi, 2026-12-30):** kompyuterda dastur koʻrinishi ayrim joylarda yoqmaydi; 01–08 maketlar tasdiqlandi. **Talablar:** 11-ux §4.11–12 · **Bajaruvchi:** Claude
- **Bajarildi:** umumiy sahifa qismlari va `DataTable` (`packages/ui-tg`), uch sahifa jadvalda, qarzdorlar va toʻlovlar tarixida server tartibi (`sort`, `dir`; toʻlovlarda usul boʻyicha jami `byMethod`), sana maydoni, yon menyu, fokus chizigʻi va boshqa aniq kamchiliklar. Telefon koʻrinishi oʻzgarmadi. Migratsiya yoʻq.
- **Qoldi:** qolgan maketlardagi sahifalar — keyingi qismlarda.

### ✅ T-590 · Mini App: pastga tortib yangilash

- **Sabab (egasi, 2026-12-30):** «Ekranni pastga tortganda yangilanish effectlarini qoʻsh». **Talablar:** 11-ux §4.13 · **Bajaruvchi:** Claude
- **Bajarildi:** `packages/ui-tg/pull-refresh*` (imo-ishora, doiracha, tebranish), `page-pull.tsx` (qaysi sahifada), `data/refresh-page.ts` (faol soʻrovlarni qayta olish, xatoda eski maʼlumot qoladi).
- **Koʻrinish (egasi tanlagan 1-variant):** oq doira (46 px), toʻladigan halqa va strelka → aylanish → yashil ✓; tebranish qoʻyib yuborilganda; yangilanmasa ✓ chiqmaydi.
- **Tekshirilmagan:** haqiqiy telefon (brauzer emulyatsiyasida sinalgan).
- Testlar: `pull-refresh.test.tsx`, `refresh-page.test.ts`, e2e `miniapp/pull-refresh.spec.ts`.

### ✅ T-591 · Excel faylda bir nechta guruh boʻlsa, har oʻquvchi oʻz guruhiga

- **Sabab (egasi, 2026-12-30):** «Boshqa guruh» tugmasi keraksiz, ikkala guruhga ham saqlansin. **Talablar:** FR-GRD-4, BR-35 · **Bogʻliqlik:** T-586, T-588 · **Bajaruvchi:** Claude
- **Bajarildi:** guruhlar oʻquvchilardan aniqlanadi (`tests/excel/group-cover.ts`), bot va ilovada bir xil; «👥 Boshqa guruh» tugmasi olib tashlandi; saqlashdan oldin «Qaysi guruhga tushadi»; bir xil ismlilar uchun «Qaysi biri?» (`picks`); boshqa ustoz oʻquvchisi sababi bilan; saqlangan fayl qayta kelsa yetishmaganlar oʻsha testga qoʻshiladi. Migratsiya yoʻq.
- **Cheklov:** ota-onalarga yuborib boʻlingan umumiy balli (savolsiz) testga keyin qoʻshib boʻlmaydi (ballar qotadi, BR-35).
- Testlar: `group-split.int.test.ts`, `excel-import.int.test.ts`, `test-import.int.test.ts`, `bot-text.test.ts`, `tests-map.test.ts`.

### ✅ T-592 · «Ota-onasi botda yoʻq»: soʻrov yuborish va guruhning umumiy QR oynasi

- **Sabab (egasi, 2026-12-30):** sahifa tushunarsiz; ota-ona markazga kelmaydi — oʻquvchi guruh QR'i orqali kiradi va ota-onasini oʻzi ulaydi. **Talablar:** FR-AUTH-1, F-01 · **Bajaruvchi:** Claude
- **Holat:** maket (`qr-oyna/ulash.png`) egasi tomonidan tasdiqlandi (2026-12-30), prodga chiqarildi.
- **Qilindi:** «Ota-onasiz» soʻzi olib tashlandi; sahifa ikki ishga boʻlindi (botdagi bolaga soʻrov — 3 kunda bir; qolganiga guruh QR oynasi, kirganlar jonli); ulangan zahoti `parent_invite` xabari; har bolaga PDF varaq botga yuborilishi shu sahifadan olindi. Migratsiya 0074 (xabar turi roʻyxati, faqat kengaytiradi).
- **Cheklov:** QR oynasidagi sanoq ilova qayta ochilsa noldan boshlanadi.
- Testlar: `guardian-coverage.int.test.ts`, `parentless.test.tsx`, `join.int.test.ts`.

### ✅ T-593 · Excel: aniq oʻquvchi soʻralmaydi (moslashtirish qoidalari)

- **Sabab (egasi, 2026-12-30):** «Mana bularni nega surab turibdi aniq ku, aniqlash mexanizmini yaxshila». **Talablar:** FR-GRD-4, BR-35 · **Bogʻliqlik:** T-591 · **Bajaruvchi:** Claude
- **Bajarildi:** hamma faol oʻquvchi bitta qidiruvda; yozilish farqlari (`names.ts`); kod + oʻxshash ism va bitta harf xato (`name-distance.ts`); «Faylda: …» izohi va «bu bola emas» (`reject`); soʻrash sababi aniq. Migratsiya yoʻq, eslab qolingan javoblar kaliti oʻzgarmadi.
- **Tekshirildi:** 300 ta oʻylab topilgan ismda xato bolaga biriktirish — 0; egasining haqiqiy fayli sinov bazasida: 38 qatordan 37 tasi oʻzi topildi, 0 ta soʻraldi, 1 tasi arxivda.
- Testlar: `student-match*.test.ts`, `test-import.int.test.ts`, `excel-import.int.test.ts`, `teacher-excel-import.test.tsx`.

### ✅ T-594 · «Ota-onasi botda yoʻq» soddalashtirildi (T-592 oʻrniga)

- **Sabab (egasi, 2026-12-30):** koʻk ekran, tushuntirish matnlari va ommaviy xabar kerak emas; ota-onaga havola oʻquvchi profilidan beriladi. **Bajaruvchi:** Claude
- **Qilindi:** guruh QR — oddiy sahifa (QR, «N tadan M tasi kirdi», kirganlar); asosiy sahifa — guruhlar va oʻquvchilar roʻyxati (bosilsa profil). «N bolaga yuborish», 3 kunlik qoida, `parent_invite` xabari olib tashlandi; botdagi «Ota-onangizni ulang» tugmasi avvalgidek. Migratsiya 0075 xabar turini roʻyxatdan chiqaradi (0074 prodga chiqib boʻlgan edi).
- Testlar: `guardian-coverage.int.test.ts`, `parentless.test.tsx`.

### ✅ T-597 · Ichki sahifalar yangi koʻrinishda: dars, guruh, ustoz

- **Sabab (egasi, 2026-12-30):** ichki sahifalar ham yangi dizaynga moslansin. **Talablar:** FR-ORG-5/6, BR-5 · **Bajaruvchi:** Claude
- **1-qism (dars):** koʻchirish, oʻrniga dars, qoʻshimcha dars — kalendar va tugmachalar; oʻrniga ustoz; bekor qilish; bekor boʻlgan dars sahifasi. Telefonda dars havolasi jadvaldagi oynani ochadi (alohida dars sahifasi yoʻq; kompyuterda — yon panel). Xabar kimga borishi tanlovi (Q-151) va pul qoidasi oʻzgarmagan.
- **2-qism (guruh):** yangi guruh bitta sahifada (kurs, ustoz, kun, xona tugmachalarda; fan kursdan olinadi), dars kunlari («har kuni boshqa vaqtda»), guruh ustozi (yordamchi chiqarish shu yerga koʻchdi), baholash, oylik davomat (chiziqli), «Sozlash» boʻlimi.
- **3-qism (ustoz va natijalar):** ustozning guruh sahifasi (bugungi dars, toʻrt ish), oʻquvchi sahifasi (toʻrt son, izoh oynada), «Eʼtibor» roʻyxati (guruh boʻyicha, sababi oddiy soʻz bilan), guruh natijalari jadvali, test natijasi («Ball qoʻyish»), titul kodlari. Xodimda oʻquvchi hisoboti kartaning «Natijalar» boʻlimini ochadi.

### ✅ T-600 · Pul sahifalari yangi koʻrinishda: kassa, toʻlov cheki, xarajat, chegirmalar

- **Sabab (egasi, 2026-12-30):** «120 ta mayda sahifa ham bor … ularni ham yangi designga moslashtirish kerak». **Talablar:** FR-PAY-4, FR-PAY-10, FR-FIN-1 · **Bajaruvchi:** Claude
- **Qilindi:** kassada farq oʻzi hisoblanadi va sababi soʻraladi; chekda «Shundan keyin» (server taqsimoti, BR-12) va tayyor rad sabablari; xarajat turi bitta bosishda; chegirmalar roʻyxati. Hisob-kitob va ruxsatlar oʻzgarmagan.
- Testlar: `work.test.tsx`, `staff.test.tsx`, `review-after.test.ts`.

### ✅ T-601 · Oylik sahifalari yangi koʻrinishda: xodim oyligi, bonus, avans, shartnomalar, «Oyligim»

- **Sabab (egasi, 2026-12-30):** ichki sahifalarni ham yangi dizaynga oʻtkazish. **Talablar:** FR-SAL-1…4, BR-28, BR-50 · **Bajaruvchi:** Claude
- **Qilindi:** ustoz oyligida berish kerak boʻlgan summa tepada; bonus/jarima — bitta forma (ustoz tanlanadi); avans va shartnoma formalari soddalashdi; «Oyligim»da bir oy tafsiloti shu sahifa ichida ochiladi (eski `/payroll/$id` havolasi ishlaydi). Hisob-kitob va ruxsatlar oʻzgarmagan.
- Testlar: `payroll.test.tsx`, `teacher-home-flow.test.tsx`.

### 🔄 T-605 · Ichki sahifalardagi 23 aniq xato (maketsiz)

- **Sabab (egasi, 2026-12-30):** ichki sahifalarni koʻrib, xatolarini tuzatish soʻraldi. **Talablar:** FR-PAY-4, FR-GRD-3, BR-5 · **Bajaruvchi:** Claude
- **1-toʻplam (2, 12, 13, 15, 20, 21, 22-qatorlar):** oylik hisob belgisi sarlavha tagida va oy soʻz bilan; «Qaytarish ·» → «Qaytarish»; chek navbatida boʻsh guruh chiqmaydi; guruh jurnalida bitta «Botga yuborish»; baho tugmasi dars boshlanganda; tezkor testda oʻquvchilar darrov chiqadi, ortiqcha xato soʻrov yoʻq; «Bayramlar» eng yaqin bayram yilida ochiladi.
- **2-toʻplam (17, 18, 19-qatorlar):** foizlar vergul bilan; «Uy vazifasi», «Administrator», «Direktor», «Dars jadvali» — bitta narsa bitta nom; eʼlon va suhbat matnidagi telefon raqami oraliq bilan (saqlangan matn oʻzgarmaydi). Karta raqami oldinroq tuzatilgan.
- **3-toʻplam (9, 10, 11, 16-qatorlar):** «Kim nima qildi»da maydon nomlari oʻzbekcha, texnik maydon va qurilma qatori yoʻq; havoladan yozuvning oʻzi ochiladi (`GET /audit/logs/:id`, `audit.view`); kirish-chiqish faqat «Kirish» filtrida; davomati belgilangan darsi boʻlmagan ustozda «0%» emas «Darsi boʻlmagan».
- **4-toʻplam (23-qator, qaror 2026-12-31):** «oʻchirish» yozuvni `archived_records` ga koʻchiradi (xarajat, shartnoma, savol-javob, toʻlov kartasi, guruhdan butunlay olib tashlash) — hisob soʻrovlari oʻzgarmaydi, «Arxiv» sahifasidan qaytadi; bogʻliq narsa oʻzgargan boʻlsa 409. Shu qarordan oldin oʻchirilganlar arxivda yoʻq.

### ✅ T-620 · Ichki sahifalar 6/6: xodimlar, sozlamalar, nazorat yangi koʻrinishda

- **Sabab (egasi, 2026-12-30):** ichki sahifalarni ham yangi dizaynga oʻtkazish. **Talablar:** FR-AUTH-5, BR-42 · **Bajaruvchi:** Claude
- **Xodimlar:** roʻyxat vazifa boʻyicha, qoʻngʻiroq yonida; xodim ichida aloqa, guruhlari, oyligi, vazifa almashtirgichlari; ruxsatlar guruhlangan va «Saqlash» bilan (02 §4). Server va ruxsat hisobi oʻzgarmagan.
- **Kurslar va xonalar, bayramlar:** bitta sahifada narx va guruhlar soni; kam kerak maydonlar «Batafsil»da; arxiv va qaytarish qatorda; bayram kunining belgisi va yil tanlagichi.
- **Sozlamalar ichi:** qisqa savol va qiymati; jarimada misol; bitta karta boʻlsa roʻyxatsiz, oʻchirish oʻrniga arxiv; «Noldan boshlash» tugmasida summa.
- **Nazorat va yordam:** ruxsat soʻrovida oyiga eski va yangi summa (server hisobi), rad etish tasdiq bilan; «Kim nima qildi» kunlar boʻyicha, kimga va qancha, yozuv pastdan ochiladi (havola ham); qoʻllanmada koʻp soʻraladiganlar; koʻzi bilan koʻrish bitta bosishda. Jurnalga yozuv egasining ismi qoʻshildi (faqat koʻrsatish).

### ✅ T-606 · Kompyuter koʻrinishi, 2-qism: dars jadvali, guruh ichi, oyliklar, hisobotlar

- **Sabab (egasi, 2026-12-30):** «Kompyuterda dasturni koʻrinishi bazi joylarda didimdagidek emas»; maketlar tasdiqlangan. **Talablar:** FR-ORG-6, BR-33, BR-50 · **Bajaruvchi:** Claude
- **Qilindi:** faqat ≥ 900 px — haftalik jadval toʻri; guruh ichi (xodim va ustoz) jadvalda; guruhlar roʻyxati jadvalda; oyliklar; barcha hisobotlar va prognozlar (`docs/11-ux.md` §4, 12-band). Telefon koʻrinishi va ruxsatlar oʻzgarmagan. 100 dan katta guruhda qarz va bot belgisi endi hamma oʻquvchida chiqadi.
- Testlar: `desk-pages.test.tsx`, `calendar-flow.test.tsx`.

### ✅ T-602 · Hisobotlar ichi va prognozlar yangi koʻrinishda (telefon); «Qarzdorlik» → «Qarzdorlar»

- **Sabab (egasi, 2026-12-30):** ichki sahifalarni ham yangi dizaynga oʻtkazish. **Talablar:** FR-FIN-3, FR-DASH-3, BR-36 · **Bajaruvchi:** Claude
- **Qilindi:** har hisobotda asosiy son tepada, taqsimoti chiziq bilan; tushumda oylar ustunlari va bitta tanlov; prognoz yaxlit millionda; «Qarzdorlik» eski havolasi «Qarzdorlar»ni ochadi, fayli oʻsha sahifada. Kompyuter jadvallari (T-606) va hisob-kitob oʻzgarmagan.
- Testlar: `reports.test.tsx`.

### ✅ T-610 · Ichki sahifalar yangi koʻrinishda: oʻquvchining test sahifalari

- **Sabab (egasi, 2026-12-30):** ichki sahifalar ham yangi dizaynga moslansin. **Talablar:** FR-TST-3, FR-GRD-5, BR-44, BR-45 · **Bajaruvchi:** Claude
- **Qilindi:** boshlash (savol soni, vaqt, muddat), ishlash (taymer, chiziq, variantlar), topshirish oynasi (javobsiz savollar raqami bilan), natija (foiz halqada, har savol ✓/✕), ota-onadagi test natijasi. API va hisob-kitob oʻzgarmagan.
- **Qaror:** ota-onada har savolning javobi serverda yoʻq — oʻrniga mavjud «eng koʻp xato» roʻyxati qoldi.
- Testlar: `student-screens.test.tsx`, `student-tests-flow.test.tsx`, `student-tests-resume.test.tsx`, `guardian/test-result.test.tsx`; e2e `question-test`, `tests-hub`.

### ✅ T-611 · Ichki sahifalar yangi koʻrinishda: ota-ona toʻlovlari

- **Sabab (egasi, 2026-12-30):** ichki sahifalar ham yangi dizaynga moslansin. **Talablar:** FR-PAY-3/7/8, FR-ATT-7, BR-13, BR-20 · **Bajaruvchi:** Claude
- **Qilindi:** «Toʻlovlar» (qarz kartasi «Toʻlash» bilan, har oy bir qatorda, cheki yoʻqolmaydi), chek, yuborilgan toʻlov bosqichlari, «kelolmaydi» tugmasida kun; oʻquvchi profilida «Sozlamalar» faqat bir nechta rol boʻlsa. Summalar serverniki, hisob oʻzgarmagan.
- **Qaror:** «Koʻproq» va xabar sozlamalari T-564 da olib tashlangan — qaytarilmadi.
- Testlar: `screens/guardian/screens.test.tsx`, `receipt.test.tsx`.

### ✅ T-612 · «Yangi test» — uch yoʻl bitta sahifada

- **Sabab (egasi, 2026-12-30):** ichki sahifalar ham yangi dizaynga moslansin (maket: besh sahifa oʻrniga bitta). **Talablar:** FR-TST-1, FR-GRD-3, Q-62, T-312 · **Bajaruvchi:** Claude
- **Qilindi:** «Fayldan · Yozaman · Qogʻozda»; eski manzillar (guruhdagi qogʻoz test, savolli test, xodimniki, darsdagi tezkor test) shu sahifani oʻsha guruh va turda ochadi.
- **Qaror:** tezkor testda ball saqlashdan oldin emas, saqlagach ochiladigan ball roʻyxatida kiritiladi (maket, 2-band). Savolli test faqat ustozda (avvalgidek).

### ✅ T-613 · Qogʻoz javoblari, kalit va ustoz jadvali

- **Sabab (egasi, 2026-12-30):** ichki sahifalar ham yangi dizaynga moslansin. **Talablar:** FR-TST-7, FR-TST-2, MT-09 · **Bajaruvchi:** Claude
- **Qilindi:** qogʻoz javoblari oʻquvchi ismi ostida yoziladi va bitta tugmada saqlanadi (mavjud toʻplam yoʻli, har qator alohida baholanadi va auditga tushadi); ustozning telefondagi jadvalida hafta almashtirgich va yangi dars qatori; kalit sahifasi sarlavhasi moslandi.
- Testlar: `screens/teacher/paper-answers.test.tsx`.

### ✅ T-595 · Ichki sahifalar 1/6: oʻquvchi amallari, ota-onasi, puli (18 sahifa)

- **Sabab (egasi, 2026-12-30):** qolgan ichki sahifalar yangi koʻrinishga oʻtsin. **Maket:** `lg-audit/yangi/qolgan/` 01–03 · **Bajaruvchi:** Claude
- **Pul (#457):** hisob ichi, jarimani kechish, pul qaytarish, toʻlov ichi, bekor qilish, toʻlovlar tarixi. `InvoiceWithLines.lines[].paid` (faqat oʻqish).
- **Ota-onasi va chegirma (#472):** ota-ona qoʻshish va sahifasi, kelgan sanasi, chegirma, davomati, toʻlov holati. `GET /billing/discounts/preview`.
- **Guruh amallari:** tahrirlash, guruhga qoʻshish, guruhi bosilganda (pastdan oyna; manzil oʻzgarmagan), koʻchirish, muzlatish, ketdi. `GET /billing/transfer-preview`, `GET /billing/freeze-preview` (faqat oʻqish); «Ketdi» sabab va izohni ham qabul qiladi.
- Rol, ruxsat va pul hisobi oʻzgarmagan. Migratsiya yoʻq.

### ✅ T-624 · Qabul: yangi oʻquvchilar va bogʻlanish soʻrovlari bitta sahifada

- **Sabab (egasi, 2026-12-30):** ichki sahifalarni ham yangi dizaynga oʻtkazish (maket `05-qabul`). **Talablar:** FR-AUTH-1, FR-STU-1, BR-3 · **Bajaruvchi:** Claude
- **Qilindi:** bogʻlanish soʻrovlari «Yangi oʻquvchilar» ichida; odam bosilganda oynada guruh tanlanadi (oy oʻrtasida summa shu yerda); rad etish — oyna; eski havolalar yangi joyni ochadi. Ruxsat va hisob-kitob oʻzgarmagan.
- Testlar: `join-requests.test.tsx`, `work.test.tsx`, `first-month-flow.test.tsx`.

### ✅ T-621 · «Xabar bormayapti»: botni bloklaganlar va yetmagan xabarlar bitta sahifada

- **Sabab (egasi, 2026-12-30):** ichki sahifalarni yangi dizaynga oʻtkazish (maket `05-qabul`). **Talablar:** FR-RPT-6 · **Bajaruvchi:** Claude
- **Qilindi:** bir odam — bitta qator, qoʻngʻiroq qatorda; xabar matni va qayta yuborish bosilganda oynada; `/staff/bot-blocked` eski havolasi shu sahifani «Bloklagan» bilan ochadi. Ruxsat oʻzgarmagan.
- Testlar: `lists.test.tsx`, `chat.test.tsx`, `staff-menu.test.ts`.

### ✅ T-622 · Qiziqqanlar sahifalari yangi koʻrinishda

- **Sabab (egasi, 2026-12-30):** ichki sahifalarni yangi dizaynga oʻtkazish (maket `06-qiziqqanlar`). **Talablar:** FR-STU-4 · **Bajaruvchi:** Claude
- **Qilindi:** roʻyxatda qoʻngʻiroq tugmasi va «Yangi»; bosqich kartochkada bir bosishda; sinov darsi va rad etish — oyna (eski havolalar ishlaydi); shaklda tugmachalar. Ruxsat va oqim (Q-87) oʻzgarmagan.
- Testlar: `leads.test.tsx`.

### ✅ T-623 · Eʼlon sahifalari yangi koʻrinishda

- **Sabab (egasi, 2026-12-30):** ichki sahifalarni yangi dizaynga oʻtkazish (maket `16-elon-va-xabar`). **Talablar:** FR-RPT-5, BR-35, Q-62 · **Bajaruvchi:** Claude
- **Qilindi:** kutilayotgan va yuborilgan alohida; bitta «Kimga?», guruhlar oynada; tugmada necha kishiga ketishi; eʼlon ichida matn va yetmaganlar (qoʻngʻiroq); ustozda guruh shu sahifada tanlanadi (`/pick/announce` ham shuni ochadi). Ruxsat va yuborish mantiqi oʻzgarmagan. «Yangi xabar» T-562 oynasi boʻlib qoldi.
- Testlar: `lists.test.tsx`, `screens.test.tsx`, `teacher-announce-flow.test.tsx`.

### ✅ T-607 · Kompyuter koʻrinishi, 3-qism: oʻquvchi va ota-ona sahifalari, umumiy bir xillik

- **Sabab (egasi, 2026-12-30):** «Kompyuterda dasturni koʻrinishi bazi joylarda didimdagidek emas»; 08-maket va shu uslub tasdiqlangan. **Talablar:** 11-ux §4.11–12 · **Bajaruvchi:** Claude
- **Qilindi (faqat ≥ 900 px):** oʻquvchi «Testlar» (koʻk karta, oʻrtacha va eng yaxshi natija, bitta jadval); oʻquvchi/ota-ona dars jadvali toʻrda; ota-ona toʻlovlari va ustoz «Oyligim» jadvalda; oʻquvchi/ota-ona menyusi rangli, tepada boʻlim nomi; asosiy tugma osilib turmaydi (mazmun ortidan, chapda); maydon, chip, segment, kun/oy tanlagich bir oʻlchamda. Telefon koʻrinishi oʻzgarmagan.
- **2-qism:** Xodimlar, Qiziqqanlar, Eʼlonlar, Chegirmalar, Jurnal, Eʼtibor, Kim nima qildi, Koʻzi bilan koʻrish, Kurslar va xonalar, titul kodlari, oylik davomat — jadvalda; qoʻshish va «Botga yuborish» sarlavha qatorida; direktor Moliyasida qarzdor bir qatorda (administratornikiga tegilmagan). Server boʻlib beradigan roʻyxatlar (jurnal, eʼlonlar, chala kelgan qiziqqanlar, koʻrish qidiruvi) mijozda tartiblanmaydi.
- Testlar: `tests-desk.test.tsx`, `payments-desk.test.tsx`, `desk-lists.test.tsx`.

### ✅ T-625 · Ishlatilmagan boʻlimlarni olib tashlash (egasi, 2026-12-31)

AI yordamchi, savol-javob, prognozlar, kassani yopish, fikr va murojaat qoldiqlari, boshlash ustasi
olib tashlandi. Prodda birorta ishlatilmagan edi. Baza jadvallari va yozuvlariga tegilmadi —
keyin kerak boʻlsa qaytadi. Eski havolalar bosh sahifaga ochiladi; `/tickets` — yozishmaga.

### ✅ T-626 · Yakuniy tekshiruv: «Orqaga», pul ruxsatlari va Direktorga soʻrovlar

- **Sabab (egasi, 2026-12-31):** T-595…T-624 birgalikda koʻrilmagan edi — 5 rolda hamma sahifa haqiqiy API bilan yurib chiqildi. **Talablar:** 11-ux §4.1, BR-18, FR-AUTH · **Bajaruvchi:** Claude
- **«Orqaga»:** ochiq oyna (toʻlov, kalendar, tasdiqlash, QR) ustida bosilsa — faqat oyna yopiladi (`useSheetBack` endi `BottomSheet`/`ActionSheet` ichida); saqlagandan keyin bir manzil ikki marta turmaydi; saqlangan formaga qaytmaydi.
- **Soʻrovlar:** limitdan katta chegirma va pul qaytarish soʻrovi yuborilgach sahifa «Kutilmagan xato» bilan buzilardi — soʻrov ketgan boʻlsa ham.
- **Ruxsat:** `billing.view` olib qoʻyilgan xodimda oʻquvchi kartasi ochilmasdi — endi ochiladi, puli koʻrinmaydi; pulga oid ruxsati yoʻq xodimga bosh sahifada bugungi tushum chiqmaydi.
- **Bir xillik:** «Qarzdorlar» hisobotlarda ham shu nom; oylikda «xodim» (administrator ham bor); doimiy oylikda «Hamma guruhlari» yozilmaydi; topilmagan chek tushuntiriladi; «Yangi test → Yozaman» umumiy uslubda.
- **Kompyuter:** boʻlak tugmalarida («Gaplashildi 1», «Oʻquvchilar 8») yozuv endi ikki qatorga tushmaydi — tugma eni yozuviga qarab.
- **Oʻrtacha baho (BR-33b):** oʻquvchi 5 va 100 ballik guruhda birga oʻqisa, ota-ona hisobotida va ustoz samaradorligida shkalalar aralashib ketardi — endi 100 ballikka keltiriladi (`grade-scale.int.test.ts`).
- Testlar: `sheet-back.test.tsx`, `student-card-flow.test.tsx`, `money-access-flow.test.tsx`.

### ✅ T-627 · Qisqa qoʻllanma (egasi, 2026-12-31)

Har rolga koʻpi bilan 8 ish: menyudagi nomi, bitta gap va sahifani ochadigan tugma (MS-34, W-36).
Birinchi kirishdagi tanishtiruv — bitta ekran, veb-panel tanishtiruvi olib tashlandi. Ikki qatordan
uzun tushuntirishlar qisqardi; pul va qaytarib boʻlmaydigan ish haqidagi ogohlantirishlar qoldi.

### ✅ T-629 · Botdagi Excel xabari: farqning sababi tushunarli (egasi, 2027-01-01)

- **Sabab:** «Faylda boshqacha yozilgan» qatoridan ustoz nima farq qilishini va nima qilishni tushunmagan. **Talablar:** FR-GRD-4, BR-35 · **Bogʻliqlik:** T-586 · **Bajaruvchi:** Claude
- Bitta qator oʻrniga sababi boʻyicha ikkita (ism yoki titul kodi), qavsda fayldagi yozuv. Moslashtirish, saqlash, tugmalar va ilova ekrani oʻzgarmadi.

### ✅ T-630 · «Xabar bormayapti»: roʻyxatda faqat haqiqatan yetmayotganlar (egasi, 2027-01-01)

- **Sabab:** «Bugun»da bloklagan 3 ta, sahifada 5 ta; keyin xabari yetgan odamlar ham turgan. **Talablar:** FR-RPT-6 · **Bogʻliqlik:** T-523 · **Bajaruvchi:** Claude
- «Bloklagan» — faqat hozir bloklagan (`bot_blocked_at`), soni «Bugun» katagi bilan bir xil. Keyin boshqa xabari yetgan odam roʻyxatda yoʻq (yozuv bazada qoladi; W-22 ham shu roʻyxatdan oʻqiydi). Bloklaganga qayta yuborish yoʻq. Har qatorda kimning ota-onasi va guruhi.

### ✅ T-631 · Tor telefonda «Hisoblanyapti» kesilmaydi (qayta tekshiruv, 2027-01-01)

- **Sabab:** «Oyligim» → «Oldingi oylar»da 320 px ekranda «Hisoblany» boʻlib kesilardi. **Talablar:** 11-ux §5 · **Bogʻliqlik:** T-557 · **Bajaruvchi:** Claude
- Roʻyxat qatorining izohi sigʻmasa keyingi qatorga oʻtadi (`ListItem`); summa «Oyligim» kartasidagi kabi birliksiz.

### ✅ T-632 · Oʻquvchi oʻziga oʻzi ota-ona boʻlib ulanmaydi (kod tekshiruvi, 2027-01-01)

- **Sabab:** oʻquvchi ota-ona havolasini oʻz Telegramida ochsa yoki raqamini ulashsa, oʻziga ota-ona boʻlib qolardi (prodda 6 ta): qarz va «kelmadi» xabari bolaga borgan, baho qulfi ochilgan. **Talablar:** BR-52, FR-AUTH-1 · **Bogʻliqlik:** T-222, T-231 · **Bajaruvchi:** Claude
- Uchala yoʻlda bitta tekshiruv (`ownStudentOf`): Telegram shu oʻquvchiniki boʻlsa — ulanmaydi, havola sarflanmaydi. Mavjud 6 tasi oʻzgarmaydi — xodim soʻrab chiqadi.

### ✅ T-633 · Pul: kech muzlatish, takror qaytarish, izsiz toʻlov (kod tekshiruvi, 2027-01-01)

- **Talablar:** BR-2, BR-9, BR-11, BR-17 · **Bogʻliqlik:** T-203, T-119 · **Bajaruvchi:** Claude
- Yopilgan oydan boshlangan muzlatish rad etiladi, kalendarda ham tanlanmaydi (ilgari puli jimgina qaytmasdi).
- Qaytarishda ham `Idempotency-Key` majburiy; sahifa qayta ochilsa yoki soʻrov qayta tasdiqlansa — bitta qaytarish.
- Toʻlov va uning auditi bitta tranzaksiyada. Oylik hisob oʻquvchi holatini qulf ostida oʻqiydi.

### ✅ T-634 · Xabarlar takrorlanmaydi va yoʻqolmaydi (kod tekshiruvi, 2027-01-01)

- **Talablar:** BR-21, FR-RPT-5/6, FR-PAY-8 · **Bogʻliqlik:** T-561, T-139 · **Bajaruvchi:** Claude
- Avtomatik eslatma ketgan kuni qoʻlda ikkinchisi ketmaydi (roʻyxatda ham «eslatilgan» turadi); bosqich kaliti kun emas, hisob + bosqich.
- «Chekni yuborish» va test shabloni ikki marta bosilsa — bitta fayl (`pressKey`, 10 soniya).
- Navbat (Redis) uzilgan paytdagi xabar hodisa qayta ishlanganda ketadi.
- Rejalashtirilgan eʼlon roʻyxati yuborish paytida yangilanadi; ham ota-ona, ham oʻquvchi boʻlgan akkauntga toʻgʻri tomon sozlamasi qoʻllanadi.
- Test natijasi arxivdagi oʻquvchi oilasiga bormaydi.

### ✅ T-635 · Har amal oʻz ruxsati bilan (kod tekshiruvi, 2027-01-01)

- **Talablar:** 02 §4–5, BR-2, BR-13, BR-16…BR-18, FR-AUD-1 · **Bogʻliqlik:** T-119, T-620 · **Bajaruvchi:** Claude
- Tasdiqlash soʻrovi turining oʻz ruxsati bilan ochiladi (`RequireAnyPermission` + xizmatda tur boʻyicha): «Toʻlov» oʻchiq admin ham chegirma va bekor qilishni soʻray oladi.
- Qarz eslatmasi yuborish — `billing.view` + `payment.create`; ruxsati yoʻqda tugma ham yoʻq. Hisobni qoʻlda yozdirish — faqat Director (oylik hisobni cron yozadi).
- Chek yuborish/tasdiqlash/rad etish auditga bir marta yoziladi.

### ✅ T-636 · Ustoz foizi bir puldan ikki marta hisoblanmaydi (kod tekshiruvi, 2027-01-01)

- **Sabab:** tasdiqlangan oydan keyin hisob tuzatilsa, boʻshagan pul yangi sana bilan qayta taqsimlanib, foizga yana kirardi; mavjud taqsimotga qoʻshilgani esa eski oyga tushardi. Prodda hali boʻlmagan. **Talablar:** BR-24, BR-27 · **Bogʻliqlik:** T-537 · **Bajaruvchi:** Claude
- `payment_allocation_moves` — taqsimotning har oʻzgarishi kuni bilan (oʻzgarmas, trigger yozadi). «Yigʻilgan pul» bazasi shundan; storno qoidasi oʻzgarmadi.

### ✅ T-637 · Oʻquvchini butunlay oʻchirish yoʻli olib tashlandi (maslahat, 2027-01-01)

- **Sabab:** tugmasi T-568 da olingan, lekin `DELETE /students/:id` ochiq, «Oʻquvchini oʻchirish» almashtirgichi hech narsa qilmasdi. **Talablar:** FR-STU-6 · **Qaror:** Q-124 bekor · **Bajaruvchi:** Claude
- Yoʻl, xizmat va `student.delete` ruxsati yoʻq; arxivlash va arxivdan chiqarish oʻzgarmadi. Eski audit yozuvi nomi bilan koʻrinaveradi.

### ✅ T-638 · Hisobot, eslatma va karta yoʻqolmaydi (maslahat, 2027-01-01)

- **Talablar:** FR-RPT-2, FR-RPT-3, FR-ATT-5, Q-129, Q-147 · **Bogʻliqlik:** T-558, T-568, T-587 · **Bajaruvchi:** Claude
- Haftalik va oylik hisobot 21:00 gacha har soat qayta tekshiriladi: server belgilangan daqiqada oʻchiq boʻlsa ham ketadi, ikkinchi marta bormaydi.
- Davomat eslatmasi guruhning amaldagi yordamchi ustozlariga ham boradi, har biriga bittadan.
- Chop etilgan shaxsiy QR karta 60 kun ishlaydi (bir martalikligicha); ekrandagi havola va guruh havolasi — 7 kun.
- Hech kim oʻqimaydigan `mv_monthly_revenue` tungi yangilanishi olib tashlandi (jadval qoldi). Oylik tiklash sinovi `@lg/contracts` yigʻilmagani uchun yiqilardi.

### ✅ T-639 · Testlar roʻyxati: «12/13 ball yozilgan» (tekshiruv, 2027-01-01)

- **Talablar:** FR-TST-1 · **Bogʻliqlik:** T-535 · **Bajaruvchi:** Claude
- Oddiy test oluvchilari test kunidagi aʼzolar: keyin kelgan oʻquvchi sanalmaydi, ochilgan roʻyxat bilan son bir xil. Onlayn test oʻzgarmadi.
