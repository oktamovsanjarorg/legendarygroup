#!/usr/bin/env bash
# ==============================================================================
# Legendary Group — Hetzner serverdagi deploy (T-021, ADR 0009). GitHub Actions SSH orqali
# `lgdeploy` user'i sifatida chaqiradi; reliz to'plami /opt/lg/releases/<TAG> ga ochilgan.
#
#   echo "$GHCR_TOKEN" | remote-deploy.sh <TAG> <GHCR_USER>
#
# GHCR tokeni stdin'dan (job'ning GITHUB_TOKEN'i — job tugashi bilan yaroqsiz); deploy oxirida
# logout — serverda uzoq muddatli registry kaliti saqlanmaydi.
#
# 1. deploydan oldin DB backup (backup.sh — RDS snapshot o'rniga)
# 2. GHCR login → deploy.sh production (compose.hetzner.yml qatlami bilan) → logout
# 3. /opt/lg/current → shu reliz; eski relizlar va image'lar tozalanadi; Telegram xabari
# Env: /etc/lg/production.env (qo'lda, 0640 root:lgdeploy — runbook hetzner-migration.md).
# ==============================================================================
set -euo pipefail

TAG="${1:?TAG}"
GHCR_USER="${2:?GHCR user}"
[[ "$TAG" =~ ^[A-Za-z0-9._-]{1,100}$ ]] || { echo "Yaroqsiz teg: $TAG" >&2; exit 1; }
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SCRIPTS="$(cd "$HERE/.." && pwd)"
RELEASE_DIR="$(cd "$SCRIPTS/../.." && pwd)"
ENV_FILE=/etc/lg/production.env
export STATE_DIR=/var/lib/lg LG_EXTRA_COMPOSE=compose.hetzner.yml
[[ -r "$ENV_FILE" ]] || { echo "XATO: $ENV_FILE o'qib bo'lmaydi" >&2; exit 1; }

STAGE="boshlanish"
cleanup() {
  local rc=$?
  docker logout ghcr.io >/dev/null 2>&1 || true
  (( rc == 0 )) || "$SCRIPTS/notify-telegram.sh" \
    "❌ LG prod: ${TAG} deploy yiqildi (bosqich: ${STAGE}). Tafsilot — GitHub Actions logida."
}
trap cleanup EXIT

echo "== 1/3 backup (deploydan oldin)"
STAGE="backup"
# Birinchi deploy'da (Postgres hali yo'q) — o'tkazib yuboriladi.
if docker ps --format '{{.Names}}' | grep -qx lg-prod-postgres-1; then
  "$HERE/backup.sh" predeploy
else
  echo "Postgres konteyneri yo'q — backup o'tkazib yuborildi (birinchi deploy)"
fi

echo "== 2/3 deploy ${TAG}"
STAGE="GHCR"
docker login ghcr.io --username "$GHCR_USER" --password-stdin >/dev/null
STAGE="deploy"
cd "$RELEASE_DIR"
"$SCRIPTS/deploy.sh" production "$TAG" --skip-snapshot # snapshot — 1-bosqichdagi backup

echo "== 3/3 tozalash"
STAGE="tozalash"
NOTES="$("$SCRIPTS/release-notes.sh" "$RELEASE_DIR/release-log.txt" /opt/lg/current/release-log.txt || true)"
ln -sfn "$RELEASE_DIR" /opt/lg/current
"$SCRIPTS/notify-telegram.sh" "✅ LG prod: yangi versiya chiqdi (${TAG})${NOTES:+

${NOTES}}"
find /opt/lg/releases -mindepth 1 -maxdepth 1 -type d -printf '%T@ %p\n' | sort -rn | tail -n +6 \
  | cut -d' ' -f2- | xargs -r rm -rf
docker image prune -af --filter "until=168h" >/dev/null || true
docker compose -p lg-prod ps --format '{{.Service}}: {{.Status}}'
