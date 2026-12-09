# Ma'lumotlar bazasini tiklash (Restore Runbook) — T-015

> **RPO:** ≤ 24 soat (kunlik dump; RDS'dagi PITR 2026-12-09 dan yo'q — ADR 0009). **RTO:** ≤ 1 soat.

Prod bazasi — Contabo `apps1`dagi `lg-prod-postgres-1` konteyneri.

---

## 1. Zaxiralar

| Turi            | Qachon            | Qayerda (S3 `lg-prod-backups-…`)   |
| :-------------- | :---------------- | :--------------------------------- |
| Kunlik          | 02:00 Toshkent    | `db/daily/` + serverda oxirgi 7 ta |
| Deploydan oldin | har deploy        | `db/predeploy/`                    |
| Oylik           | har oyning 1-kuni | `db/monthly/`                      |
| Sirlar (env)    | fayl o'zgarganda  | `secrets/`                         |

Hammasi age bilan shifrlangan. Maxfiy kalit serverda **yo'q**: egasida `~/.config/lg/backup-age.key` + SSM `/lg/backup/AGE_IDENTITY`.

---

## 2. Tiklash

1. Dump'ni oling: serverdan `/var/backups/lg/lg-*.dump.age` yoki S3'dan (AWS admin — server kaliti faqat yozadi).
2. Operator kompyuterida oching: `age -d -i ~/.config/lg/backup-age.key -o lg.dump lg-….dump.age`; `sha256sum lg.dump`.
3. Serverga: `scp lg.dump apps1:/tmp/`, so'ng `sudo install -o lgdeploy -m 600 /tmp/lg.dump /var/backups/lg/lg.dump`.
4. **Joriy baza o'chadi** — avval holatini saqlang: `sudo -u lgdeploy /opt/lg/current/infra/scripts/vps/backup.sh predeploy`.
5. `sudo -u lgdeploy /opt/lg/current/infra/scripts/vps/cutover-restore.sh /var/backups/lg/lg.dump <sha256>`.
6. Monitoring kengaytmasi: `/opt/monitor/scripts/setup-project-db.sh lg-prod-postgres-1 lg-prod`.
7. Ochiq dump'larni hamma joydan o'chiring.

Server yo'qolgan bo'lsa — [vps-migration.md](vps-migration.md) §Tiklash.

**Sinov (2026-12-09):** Contabo'dagi birinchi kunlik backup shifrdan ochilib, alohida Postgres'ga tiklandi — qatorlar soni mos.

---

## 4. 3-ssenariy: Oylik avtomatlashtirilgan Drill (Sinov)

Zaxiralar ishlayotganiga ishonch hosil qilish uchun har oyda zaxiradan tiklash drill o'tkaziladi.

### 4.1. Lokal yoki CI muhitida sinash

```bash
./scripts/backup-restore-drill.sh
```

Ushbu skript quyidagilarni avtomatik bajaradi:

1. Joriy bazaning to'liq shifrlangan zaxirasini oladi.
2. SHA-256 xesh summasini hisoblaydi va tekshiradi.
3. Vaqtinchalik izolyatsiyalangan test bazasini yaratadi (`lg_drill_<timestamp>`).
4. Zaxirani test bazasiga tiklaydi.
5. Asosiy jadvallardagi yozuvlar sonini va yaxlitligini tekshiradi (`users`, `branches`, `roles`).
6. Vaqtinchalik bazani tozalaydi.
7. Telegram kanaliga yoki adminga `@LGAlertBot` orqali muvaffaqiyat hisobotini jo'natadi.

### 4.2. GitHub Actions orqali oylik ishga tushirish

`.github/workflows/backup-restore-drill.yml` har oyning 1-sanasida avtomatik ishga tushadi yoki GitHub UI orqali qo'lda `Run workflow` tugmasi bilan ishga tushiriladi.

## 5. Prod RDS snapshot drill (haqiqiy zaxira)

`backup-restore-drill.yml` faqat CI'dagi seed bazani sinaydi. Prod zaxirasi esa RDS avtomatik
snapshot'lari (14 kun saqlanadi) — ular quyidagicha sinaladi:

1. Eng oxirgi snapshot: `aws rds describe-db-snapshots --db-instance-identifier lg-prod --snapshot-type automated`.
2. Vaqtinchalik instansiya (ommaga yopiq, prod SG/subnet/parametr guruhi):
   `aws rds restore-db-instance-from-db-snapshot --db-instance-identifier lg-drill-<sana> --db-snapshot-identifier <snapshot> --db-instance-class db.t4g.micro --db-subnet-group-name lg-prod --vpc-security-group-ids <db-sg> --db-parameter-group-name lg-prod-pg18 --no-publicly-accessible --no-multi-az --tags Key=Purpose,Value=restore-drill`
3. Solishtirish (SSM orqali, api konteynerida): `infra/scripts/drill/compare.mjs` —
   `DRILL_HOST=<endpoint> SNAPSHOT_TIME=<snapshot vaqti, UTC>`. Natija `ok: true` bo'lishi shart.
4. O'chirish: `aws rds delete-db-instance --db-instance-identifier lg-drill-<sana> --skip-final-snapshot --delete-automated-backups`.

### Natijalar

| Sana       | Snapshot                     | Tiklash vaqti | Natija                                                                                                   |
| ---------- | ---------------------------- | ------------- | -------------------------------------------------------------------------------------------------------- |
| 2026-11-15 | rds:lg-prod-2026-11-14-21-07 | ~9 daqiqa     | ✅ `ok: true` — 64 jadval, users/audit_logs soni va pul yig'indilari teng, 11 ta forbid_mutation trigger |

RTO (tiklash): ~10 daqiqa + DNS/konfiguratsiya almashtirish; RPO: PITR — 5 daqiqagacha, snapshot — 24 soat.
