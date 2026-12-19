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

## 5. Contabo tiklash sinovi (S-05) — haqiqiy zaxira

RDS (eski joy) 2026-12-09 da o'chirilgan; endi sinov S3 dagi age-shifrlangan dump bilan, Contabo'da. Prod bazasiga **yozilmaydi**.

**Kim:** maxfiy kalit faqat egasida (§1), shuning uchun sinovni egasi o'tkazadi (ishchi/server ocha olmaydi). **Qachon:** har oy 1-kuni (oylik dump chiqqach) va har yirik migratsiyadan keyin.

1. Dump'ni S3'dan oling (AWS admin): `aws s3 cp s3://<lg-prod-backups-…>/db/daily/<oxirgi>.dump.age .` va `.sha256` ni ham.
2. Kalitni vaqtincha serverga bermang: dump'ni `scp` qiling yoki skriptni kalit turgan kompyuterda (docker + age bilan) ishga tushiring. Serverda: `scp lg-….dump.age* apps1:/tmp/drill/`.
3. Ishga tushiring: `infra/scripts/vps/restore-drill.sh /tmp/drill/lg-….dump.age ~/.config/lg/backup-age.key`.
   Skript: sha256 tekshiradi → ochadi → tarmoqsiz vaqtinchalik `postgres:18.6-alpine` konteynerida tiklaydi → prod bilan (read-only) solishtiradi: jadvallar soni, `forbid_mutation` trigger'lari, 10 ta asosiy jadval, `audit_logs`, `payments`/`ledger_entries` yig'indilari (faqat dump vaqtigacha yaratilganlar).
4. Oxirgi qator `"ok":true` bo'lishi shart (farq bo'lsa `FARQ` bloki chiqadi, exit 1). Konteyner va ochiq dump chiqishda o'zi o'chadi.
5. `/tmp/drill/` ni o'chiring va natijani quyidagi jadvalga yozing.

**Cheklov:** oylik _avtomatik_ sinov (kalitsiz) mumkin emas — kalit serverda bo'lmasligi §1 qoidasi. `backup-restore-drill.yml` faqat CI'dagi seed bazani sinaydi (skript/migratsiya buzilmaganini ko'rsatadi), prod zaxirasini emas.

### Natijalar

| Sana         | Zaxira                         | Tiklash vaqti | Natija                                                                               |
| ------------ | ------------------------------ | ------------- | ------------------------------------------------------------------------------------ |
| 2026-12-09   | Contabo birinchi kunlik backup | —             | ✅ qatorlar soni mos (qo'lda)                                                        |
| 2026-12-19   | skript sinovi (sun'iy baza)    | <1 s          | ✅ `ok:true`; farq sun'iy ravishda kiritilganda `ok:false` — skript to'g'ri ishlaydi |
| _kutilmoqda_ | S3 `db/daily` oxirgi (egasi)   | —             | haqiqiy dump bilan birinchi sinov egasi kalitni berganda o'tkaziladi                 |

RTO ≈ dump yuklash + tiklash (788 KB dump uchun soniyalar) + `cutover-restore.sh`; RPO ≤ 24 soat.
