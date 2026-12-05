# AWS xarajatini kamaytirish (2026-12-06)

Egasi (2026-12-06): «yangi serverga ko'chirishga shoshilmayman, hozircha AWS'da qoladi — xarajatni
imkon qadar kamaytirib qo'y». Hetzner ko'chishi (ADR 0009, T-021) **to'xtatildi**: server va
`cd-hetzner.yml` (faqat qo'lda) turibdi, DNS AWS'da.

## 1. O'lchov (Cost Explorer, kreditlarsiz, hisob 902020936162)

Hozir hisobni AWS kreditlari to'liq qoplaydi (to'lanadigan ≈ $0), lekin kreditlar tugasa LG taxminan:

| Resurs                                  | Holat                                                  | ≈ $/oy |
| --------------------------------------- | ------------------------------------------------------ | ------ |
| EC2 `lg-prod` t4g.medium (4 GB)         | konteynerlar jami ~335 MB, load ≈ 0                    | 28     |
| RDS `lg-prod-v2` db.t4g.small           | ishlayotgan baza, DB ~16 MB                            | 25     |
| RDS `lg-prod` db.t4g.small              | **24-noyabrdan beri 0 ulanish** (ko'chirishdan qolgan) | 25     |
| EBS 40 GB, IPv4, RDS disk, KMS, Secrets | —                                                      | ~10    |
| AWS Business Support+ (butun hisob)     | dekabrda $29                                           | 29+    |

Hisobda boshqa loyihalar ham bor (utest, onatili, samarqand, samduax) — ularga tegilmaydi.
OpenTofu state bu hisobda yo'q (eski 560418470850 da) — o'zgarishlar CLI bilan, shu hujjatda qayd.

## 2. Qadamlar

`infra/scripts/aws-cost-cut.sh` — avval ko'rish rejimi, keyin `--apply` (tunda, EC2 ~2 daqiqa to'xtaydi):

```bash
aws login --profile yangi
bash infra/scripts/aws-cost-cut.sh            # nima qilinadi
bash infra/scripts/aws-cost-cut.sh --apply    # bajarish
```

1. `lg-prod` RDS — yakuniy snapshot (`lg-prod-final-<sana>`) bilan o'chiriladi. **−$25**
2. `lg-prod-v2` → db.t4g.micro, keyingi texnik oynada (dushanba 03:30 Toshkent). **−$12**
3. EC2 → t4g.small (+1 GB swap). **−$14**
4. Eski `predeploy` snapshotlar — oxirgi 5 tasi qoladi.

Jami ≈ **−$50/oy** (LG ~$85 → ~$35).

**Business Support+** (hisob darajasida, ~$29+/oy): kerak bo'lmasa — konsol → Support → Support plans →
Basic. Boshqa loyihalarga ham ta'sir qiladi, shuning uchun egasi hal qiladi (skript tegmaydi).

`lg-migr-temp-902020936162` bucket'ida 24-noyabrdagi ko'chirish dump'i (`lg.dump`, `pg.tgz`) turibdi —
narxi sezilmaydi, lekin shaxsiy ma'lumot: kerak bo'lmasa o'chiring.

## 3. Qaytarish

- RDS: `aws rds restore-db-instance-from-db-snapshot --db-snapshot-identifier lg-prod-final-<sana> …`
- Sinf/tur: xuddi shu buyruqlar eski qiymat bilan (`db.t4g.small`, `t4g.medium`).

## 4. Terraform bilan moslik

`envs/prod` o'lchamlari skript qiymatlariga keltirildi (`t4g.small`, `db.t4g.micro`) — keyingi
`tofu apply` ularni qaytarib kattalashtirmaydi.

⚠️ Terraform state'dagi RDS — `lg-prod` (`local.name`); haqiqiy ishlayotgan baza `lg-prod-v2`
(24-noyabr ko'chirishida qo'lda yaratilgan). Skript `lg-prod`ni o'chirgach, `tofu plan` uni qayta
yaratmoqchi bo'ladi. Shuning uchun **`tofu apply`dan oldin** state'ni moslang:

```bash
cd infra/terraform/envs/prod
tofu state rm aws_db_instance.main                                # `tofu state list` bilan tekshiring
tofu import aws_db_instance.main lg-prod-v2
# database.tf: identifier = "${local.name}-v2" — so'ng `tofu plan` o'zgarishsiz bo'lishi kerak
```

Bu qilinmaguncha prod uchun `tofu apply` ishlatilmaydi.
