# ADR 0009 — Prod Hetzner'ga: bitta server, Postgres konteynerda, S3 AWS'da qoladi

- **Holat:** Qabul qilingan · 2026-12-05 (egasi: "loyihani Hetzner'ga ko'chiraylik")
- **2026-12-09 o'zgarish:** provayder Hetzner → **Contabo** (Cloud VPS 6 `apps1`, boshqa loyihalar bilan umumiy). Qaror mazmuni (bitta host, compose, S3/IAM, backup) o'zgarmaydi; fayl nomlari `hetzner` → `vps` (`compose.vps.yml`, `infra/scripts/vps/`, `cd-vps.yml`).
- **O'rnini bosadi:** ADR 0003'ning hosting qismi (EC2 + RDS + ECR + SSM deploy)

## Kontekst

AWS'da prod ~$70+/oy: EC2 t4g.medium + RDS db.t4g.small (+ ishlatilmay turgan ikkinchi RDS
`lg-prod`). Haqiqiy yuklama (2026-12-05 o'lchov): konteynerlar jami ~330 MB RAM, load 0.02,
DB 16 MB, S3 fayllar 22 MB. Egasi Hetzner Cloud CPX12 (1 vCPU AMD, 2 GB, 40 GB, Helsinki,
~€12/oy) yaratdi; arzonroq CX23 sotuvda yo'q.

## Qaror

- **Hamma servis bitta Hetzner serverda**, `compose.prod.yml` + `compose.vps.yml` qatlami:
  Postgres 18 konteynerda (RDS o'rniga), 2 GB swap. Jadval egasi nomi RDS'dagi bilan bir xil
  (`lg_owner`) — dump egalik va `lg_app` grant'lari bilan o'zgarmay tiklanadi.
- **Image'lar — GHCR** (amd64), deploy — GitHub Actions → SSH (`lgdeploy`, sudo'siz, faqat docker),
  `production` environment tasdig'i saqlanadi. GHCR tokeni — job'ning `GITHUB_TOKEN`'i, deploy oxirida logout.
- **Sirlar** — faqat serverda `/etc/lg/production.env` (0640 root:lgdeploy); shifrlangan nusxasi
  backup bilan S3'ga (o'zgarganda).
- **S3 AWS'da qoladi** (fayllar + backuplar): hajm kichik (oyiga sentlar), backup serverdan tashqarida
  bo'lishi shart. Kirish — ikki cheklangan IAM user: `lg-hetzner-files` (files bucket RW),
  `lg-hetzner-backup` (backups bucket'ga faqat PutObject — o'qiy/o'chira olmaydi, Object Lock 35 kun).
- **Backup** (RDS PITR o'rniga): har kuni 02:00 (Toshkent) va har deploydan oldin `pg_dump -Fc` →
  `age` (ochiq kalit serverda, maxfiy — egasida + SSM `/lg/backup/AGE_IDENTITY`) → S3. Oyning 1-kuni —
  `db/monthly/`. Lokal oxirgi 7 ta.
- Host: ufw (22/80/443), SSH faqat kalit, root kirmaydi, fail2ban, unattended-upgrades
  (`infra/scripts/vps/bootstrap-host.sh`).

## Muqobillar

- _Hetzner Object Storage_ — minimal to'lov ~€6/oy, 22 MB uchun AWS S3'dan qimmat.
- _Fayllar ham serverda (MinIO va h.k.)_ — server yo'qolsa fayllar ham yo'qoladi.
- _Dedicated server (promo $50)_ — €40+/oy, yuklamaga nisbatan ortiqcha.
- _CPX12 kichik emasmi_ — limitlar yuqori chegara, rezerv emas; o'lchangan sarf 2 GB'ning ~1/6 qismi.

## Oqibatlar

- (+) Narx ~€12/oy (S3 bilan), AWS'da faqat S3 + IAM + SSM qoladi.
- (−) PITR yo'q: eng yomon holatda oxirgi kunlik/deploy oldi backup'gacha ma'lumot yo'qolishi mumkin
  (RPO ≤ 24 soat). Yuklama oshsa — WAL arxivlash (pgBackRest/wal-g) qo'shiladi.
- (−) DB va ilova bitta hostda (SPOF). Tiklash: yangi server, `bootstrap-host.sh`, env (S3 `secrets/`) va
  `cutover-restore.sh` (runbook vps-migration.md §Tiklash).
