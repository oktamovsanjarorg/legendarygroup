#!/usr/bin/env bash
# ==============================================================================
# Legendary Group — Postgres backup (T-021, ADR 0009; 06 §5). Hetzner'da RDS PITR yo'q — shu
# skript yagona himoya, shuning uchun har kuni (lg-backup.timer, 02:00 Toshkent) + har deploydan oldin.
#
#   backup.sh daily|predeploy
#
# pg_dump -Fc (konteyner ichida) → age bilan shifrlash (faqat ochiq kalit serverda; maxfiy kalit
# egasida, serverda YO'Q) → SHA256 → S3 backups bucket (Object Lock, faqat PutObject huquqli
# alohida IAM user). Har oyning 1-kuni nusxa `db/monthly/`ga ham. Lokal: oxirgi 7 ta shifrlangan.
# Env fayl (sirlar) o'zgargan bo'lsa — u ham shifrlanib `secrets/`ga (server yo'qolsa tiklash uchun).
# Xato — texnik chatga alert va exit 1.
# ==============================================================================
set -euo pipefail

MODE="${1:?daily|predeploy}"
[[ "$MODE" == daily || "$MODE" == predeploy ]] || { echo "Noma'lum rejim: $MODE" >&2; exit 1; }
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ENV_FILE="${ENV_FILE:-/etc/lg/production.env}"
LOCAL_DIR=/var/backups/lg
AWS_CLI_IMAGE=amazon/aws-cli:2.32.9
set -a
# shellcheck source=/dev/null
source "$ENV_FILE"
set +a
: "${POSTGRES_USER:?}" "${POSTGRES_DB:?}" "${BACKUP_AGE_RECIPIENT:?}" "${BACKUP_S3_BUCKET:?}"
: "${S3_REGION:?}" "${BACKUP_AWS_ACCESS_KEY_ID:?}" "${BACKUP_AWS_SECRET_ACCESS_KEY:?}"

trap 'rc=$?; (( rc == 0 )) || "$HERE/../notify-telegram.sh" "🚨 LG prod: DB backup (${MODE}) yiqildi — serverda journalctl -u lg-backup"' EXIT

umask 077
mkdir -p "$LOCAL_DIR"
STAMP="$(date -u +%Y-%m-%dT%H%M%SZ)"
NAME="lg-${STAMP}-${MODE}.dump.age"
OUT="$LOCAL_DIR/$NAME"

# Shifrlanmagan dump diskka tushmaydi: pg_dump → age to'g'ridan-to'g'ri pipe.
docker exec lg-prod-postgres-1 pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc -Z 6 \
  | age -r "$BACKUP_AGE_RECIPIENT" -o "$OUT.part"
[[ -s "$OUT.part" ]] || { echo "XATO: bo'sh dump" >&2; exit 1; }
mv "$OUT.part" "$OUT"
(cd "$LOCAL_DIR" && sha256sum "$NAME" > "$NAME.sha256")

s3() {
  docker run --rm -v "$LOCAL_DIR:/b:ro" \
    -e AWS_ACCESS_KEY_ID="$BACKUP_AWS_ACCESS_KEY_ID" \
    -e AWS_SECRET_ACCESS_KEY="$BACKUP_AWS_SECRET_ACCESS_KEY" \
    -e AWS_DEFAULT_REGION="$S3_REGION" "$AWS_CLI_IMAGE" s3 "$@" --only-show-errors
}
put() { s3 cp "/b/$1" "s3://${BACKUP_S3_BUCKET}/$2/$1"; }

PREFIX="db/daily"
[[ "$MODE" == predeploy ]] && PREFIX="db/predeploy"
put "$NAME" "$PREFIX"
put "$NAME.sha256" "$PREFIX"
if [[ "$MODE" == daily && "$(TZ=Asia/Tashkent date +%d)" == "01" ]]; then
  put "$NAME" db/monthly
  put "$NAME.sha256" db/monthly
fi

# Sirlar nusxasi — faqat o'zgarganda (Object Lock: har yozuv saqlanib qoladi).
SUM="$(sha256sum "$ENV_FILE" | cut -d' ' -f1)"
if [[ "$(cat "$LOCAL_DIR/.env.sha256" 2>/dev/null || true)" != "$SUM" ]]; then
  ENV_NAME="production-${STAMP}.env.age"
  age -r "$BACKUP_AGE_RECIPIENT" -o "$LOCAL_DIR/$ENV_NAME" "$ENV_FILE"
  put "$ENV_NAME" secrets
  rm -f "$LOCAL_DIR/$ENV_NAME"
  echo "$SUM" > "$LOCAL_DIR/.env.sha256"
fi

# Lokal: oxirgi 7 ta dump (+ .sha256).
ls -1t "$LOCAL_DIR"/lg-*.dump.age | tail -n +8 | while read -r f; do rm -f "$f" "$f.sha256"; done
echo "✅ backup: ${PREFIX}/${NAME} ($(du -h "$OUT" | cut -f1))"
