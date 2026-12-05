#!/usr/bin/env bash
# AWS xarajatini kamaytirish (2026-12-06, egasi: «aws da qoladi… harajatlarni kamaytirib qo'y»).
# Runbook: docs/runbooks/aws-cost.md. Faqat LG resurslari — hisobdagi boshqa loyihalarga tegmaydi.
#
#   bash infra/scripts/aws-cost-cut.sh            # nima qilinishini ko'rsatadi (hech narsa o'zgarmaydi)
#   bash infra/scripts/aws-cost-cut.sh --apply    # bajaradi (EC2 ~2 daqiqa to'xtaydi — tunda ishga tushiring)
#
# Qadamlar (har biri qayta ishga tushirishga xavfsiz — bajarilgan bo'lsa o'tkazib yuboriladi):
#   1. Ishlatilmayotgan RDS `lg-prod` (24-noyabrdan beri 0 ulanish) — yakuniy snapshot bilan o'chiriladi.
#   2. Ishlayotgan RDS `lg-prod-v2`: db.t4g.small → db.t4g.micro, keyingi texnik oynada
#      (yakshanba 22:30 UTC = dushanba 03:30 Toshkent) — kunduzi uzilish yo'q.
#   3. EC2 `lg-prod`: 1 GB swap (zaxira), so'ng t4g.medium → t4g.small (stop → o'zgartirish → start).
#   4. Eski `predeploy` qo'lda snapshotlar — oxirgi 5 tasi qoladi.
set -euo pipefail

# LG faqat eu-central-1 da; shell muhitidagi boshqa region adashtirmasin.
export AWS_PROFILE="${AWS_PROFILE:-yangi}" AWS_REGION=eu-central-1 AWS_DEFAULT_REGION=eu-central-1
ACCOUNT=902020936162
INSTANCE=i-07ca8804414e23455
IDLE_DB=lg-prod
LIVE_DB=lg-prod-v2
EC2_TYPE=t4g.small
DB_CLASS=db.t4g.micro
KEEP_SNAPSHOTS=5
HEALTH_URL=https://app.legendary-academy.uz/api/health/live

APPLY=false
[[ "${1:-}" == "--apply" ]] && APPLY=true

run() {
  echo "  → $*"
  if $APPLY; then "$@"; fi
}

actual=$(aws sts get-caller-identity --query Account --output text)
if [[ "$actual" != "$ACCOUNT" ]]; then
  echo "XATO: profil $AWS_PROFILE boshqa hisobda ($actual). Avval: aws login --profile yangi" >&2
  exit 1
fi
$APPLY || echo "Ko'rish rejimi — hech narsa o'zgarmaydi. Bajarish uchun: --apply"

echo "1. Ishlatilmayotgan RDS $IDLE_DB"
if aws rds describe-db-instances --db-instance-identifier "$IDLE_DB" >/dev/null 2>&1; then
  conns=$(aws cloudwatch get-metric-statistics --namespace AWS/RDS --metric-name DatabaseConnections \
    --dimensions Name=DBInstanceIdentifier,Value="$IDLE_DB" \
    --start-time "$(date -u -d '-3 days' +%FT%TZ)" --end-time "$(date -u +%FT%TZ)" \
    --period 86400 --statistics Maximum --query 'max(Datapoints[].Maximum)' --output text)
  if [[ "$conns" != "0.0" && "$conns" != "None" ]]; then
    echo "  ! oxirgi 3 kunda ulanish bor ($conns) — o'tkazib yuborildi" >&2
  else
    run aws rds modify-db-instance --db-instance-identifier "$IDLE_DB" --no-deletion-protection \
      --apply-immediately --output text --query DBInstance.DBInstanceIdentifier
    run aws rds delete-db-instance --db-instance-identifier "$IDLE_DB" \
      --final-db-snapshot-identifier "$IDLE_DB-final-$(date +%F)" --output text \
      --query DBInstance.DBInstanceStatus
  fi
else
  echo "  ✓ allaqachon yo'q"
fi

echo "2. RDS $LIVE_DB → $DB_CLASS (texnik oynada)"
cur=$(aws rds describe-db-instances --db-instance-identifier "$LIVE_DB" \
  --query 'DBInstances[0].[DBInstanceClass,PendingModifiedValues.DBInstanceClass]' --output text)
if [[ "$cur" == *"$DB_CLASS"* ]]; then
  echo "  ✓ $cur"
else
  run aws rds modify-db-instance --db-instance-identifier "$LIVE_DB" --db-instance-class "$DB_CLASS" \
    --no-apply-immediately --output text --query DBInstance.PendingModifiedValues
fi

echo "3. EC2 $INSTANCE → $EC2_TYPE"
type=$(aws ec2 describe-instances --instance-ids "$INSTANCE" \
  --query 'Reservations[0].Instances[0].InstanceType' --output text)
if [[ "$type" == "$EC2_TYPE" ]]; then
  echo "  ✓ $type"
else
  # Swap — 2 GB da kutilmagan cho'qqi (deploy paytida ikki image) OOM bo'lmasin.
  swap='[ -f /swapfile ] || { fallocate -l 1G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile && echo "/swapfile none swap sw 0 0" >> /etc/fstab; }; swapon --show'
  run aws ssm send-command --instance-ids "$INSTANCE" --document-name AWS-RunShellScript \
    --parameters "commands=[\"$swap\"]" --output text --query Command.CommandId
  $APPLY && sleep 10
  run aws ec2 stop-instances --instance-ids "$INSTANCE" --output text --query 'StoppingInstances[0].CurrentState.Name'
  run aws ec2 wait instance-stopped --instance-ids "$INSTANCE"
  run aws ec2 modify-instance-attribute --instance-id "$INSTANCE" --instance-type "{\"Value\":\"$EC2_TYPE\"}"
  run aws ec2 start-instances --instance-ids "$INSTANCE" --output text --query 'StartingInstances[0].CurrentState.Name'
  run aws ec2 wait instance-running --instance-ids "$INSTANCE"
  if $APPLY; then
    for _ in $(seq 1 30); do
      curl -fsS -o /dev/null "$HEALTH_URL" && { echo "  ✓ sog'liq tekshiruvi o'tdi"; break; }
      sleep 10
    done
  fi
fi

echo "4. Eski predeploy snapshotlar (oxirgi $KEEP_SNAPSHOTS tasi qoladi)"
mapfile -t old < <(aws rds describe-db-snapshots --db-instance-identifier "$LIVE_DB" --snapshot-type manual \
  --query 'sort_by(DBSnapshots[?starts_with(DBSnapshotIdentifier, `'"$LIVE_DB"'-predeploy-`)], &SnapshotCreateTime)[].DBSnapshotIdentifier' \
  --output text | tr '\t' '\n' | grep . | head -n "-$KEEP_SNAPSHOTS")
for s in "${old[@]}"; do
  run aws rds delete-db-snapshot --db-snapshot-identifier "$s" --output text --query DBSnapshot.Status
done
[[ ${#old[@]} -eq 0 ]] && echo "  ✓ o'chiriladigan yo'q"

echo "Tayyor. Business Support+ obunasini konsolda tekshiring — docs/runbooks/aws-cost.md §2."
