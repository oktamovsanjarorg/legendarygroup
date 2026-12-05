#!/usr/bin/env bash
# ==============================================================================
# Legendary Group — dump'dan Hetzner Postgres'ini tiklash (T-021; runbook hetzner-migration.md).
# `lgdeploy` sifatida, /opt/lg/current ichidan:
#
#   cutover-restore.sh <dump fayl (pg_dump -Fc, shifrlanmagan)> <kutilgan sha256>
#
# Ko'chirish kuni (RDS → Hetzner) va server yo'qolganda (backup.sh dump'i, `age -d` bilan ochilgan).
# api/worker/bot to'xtatiladi → baza NOLDAN yaratiladi (eski ma'lumot o'chadi!) → `lg_app` roli →
# pg_restore (xato bo'lsa — to'xtaydi) → migrate (ilova login'i + yangi migratsiyalar) → stek ko'tariladi.
# ==============================================================================
set -euo pipefail

DUMP="${1:?dump fayl}"
SHA="${2:?kutilgan sha256}"
ENV_FILE=/etc/lg/production.env
cd "$(dirname "${BASH_SOURCE[0]}")/../../.."
[[ "$(sha256sum "$DUMP" | cut -d' ' -f1)" == "$SHA" ]] || { echo "XATO: sha256 mos emas" >&2; exit 1; }
set -a
# shellcheck source=/dev/null
source "$ENV_FILE"
set +a
LG_TAG="$(cat /var/lib/lg/production.current_tag)"
export LG_TAG
C=(docker compose -p lg-prod --env-file "$ENV_FILE" -f compose.prod.yml -f compose.hetzner.yml)
PSQL=(docker exec -i lg-prod-postgres-1 psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER")

echo "== 1/4 ilova to'xtatiladi (postgres va redis qoladi)"
"${C[@]}" stop caddy bot api worker

echo "== 2/4 baza qayta yaratiladi: ${POSTGRES_DB}"
"${PSQL[@]}" -d postgres -q <<SQL
SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '${POSTGRES_DB}' AND pid <> pg_backend_pid();
DROP DATABASE IF EXISTS "${POSTGRES_DB}";
CREATE DATABASE "${POSTGRES_DB}" OWNER "${POSTGRES_USER}";
DO \$\$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'lg_app') THEN CREATE ROLE lg_app NOLOGIN; END IF;
END \$\$;
SQL

echo "== 3/4 pg_restore"
docker exec -i lg-prod-postgres-1 pg_restore --exit-on-error -U "$POSTGRES_USER" -d "$POSTGRES_DB" <"$DUMP"
"${PSQL[@]}" -d "$POSTGRES_DB" -Atc \
  "select 'users=' || (select count(*) from users) || ' payments=' || (select count(*) from payments) || ' ledger=' || (select count(*) from ledger_entries)"

echo "== 4/4 migrate + stek"
"${C[@]}" run --rm migrate
"${C[@]}" up -d --wait
"${C[@]}" ps --format '{{.Service}}: {{.Status}}'
echo "✅ tiklandi"
