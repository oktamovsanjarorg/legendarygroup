#!/usr/bin/env bash
# ==============================================================================
# Legendary Group — Contabo'da tiklash sinovi (S-05, docs/runbooks/restore.md §6)
#
#   restore-drill.sh <lg-….dump.age | lg.dump> [age-maxfiy-kalit]
#
# S3'dagi oxirgi zaxirani (age) ochadi → vaqtinchalik, tarmoqsiz Postgres konteynerida tiklaydi →
# prod bilan qatorlar soni va pul yig'indilarini solishtiradi (faqat snapshot vaqtigacha yaratilganlar).
# PROD BAZASIGA YOZILMAYDI: solishtirish read-only tranzaksiyada (`default_transaction_read_only`).
# Ochiq dump faqat 0700 vaqtinchalik papkada; chiqishda o'chiriladi. Natija: oxirgi qator JSON, ok:true bo'lishi shart.
# ==============================================================================
set -euo pipefail

SRC="${1:?Foydalanish: $0 <dump.age|dump> [age-kalit]}"
KEY="${2:-}"
PROD_CT="${PROD_PG_CONTAINER:-lg-prod-postgres-1}"
PROD_USER="${PROD_PG_USER:-claude_ro}"
PROD_DB="${PROD_PG_DB:-legendary}"
PG_IMAGE="${DRILL_PG_IMAGE:-postgres:18.6-alpine}"
CT="lg-drill-pg-$$"
WORK="$(mktemp -d)"
chmod 700 "$WORK"
cleanup() { docker rm -f "$CT" >/dev/null 2>&1 || true; rm -rf "$WORK"; }
trap cleanup EXIT
T0=$(date +%s)

# 1. Ochish va yaxlitlik
DUMP="$WORK/lg.dump"
if [[ "$SRC" == *.age ]]; then
  [[ -n "$KEY" ]] || { echo "XATO: .age fayl uchun maxfiy kalit kerak" >&2; exit 1; }
  if [[ -f "$SRC.sha256" ]]; then (cd "$(dirname "$SRC")" && sha256sum -c "$(basename "$SRC").sha256"); fi
  age -d -i "$KEY" -o "$DUMP" "$SRC"
else
  cp "$SRC" "$DUMP"
fi
# Snapshot vaqti: fayl nomidan (lg-2026-12-18T210001Z-daily…); topilmasa — hozir
if [[ "$(basename "$SRC")" =~ ([0-9]{4}-[0-9]{2}-[0-9]{2})T([0-9]{2})([0-9]{2})([0-9]{2})Z ]]; then
  SNAP="${BASH_REMATCH[1]}T${BASH_REMATCH[2]}:${BASH_REMATCH[3]}:${BASH_REMATCH[4]}Z"
else
  SNAP="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
fi

# 2. Vaqtinchalik Postgres: tashqi portsiz, izolyatsiyalangan tarmoqsiz
docker run -d --name "$CT" --network none -e POSTGRES_PASSWORD=drill -e POSTGRES_DB=drill \
  -v "$WORK:/d:ro" "$PG_IMAGE" >/dev/null
for _ in $(seq 1 60); do docker exec "$CT" pg_isready -U postgres -d drill >/dev/null 2>&1 && break; sleep 1; done
docker exec "$CT" pg_isready -U postgres -d drill >/dev/null

# 3. Tiklash (rollar yo'q — --no-owner/--no-privileges)
T1=$(date +%s)
docker exec "$CT" pg_restore -U postgres -d drill --no-owner --no-privileges --exit-on-error /d/lg.dump
RESTORE_S=$(( $(date +%s) - T1 ))

# 4. Solishtirish: bir xil so'rov ikkala bazada
TABLES=(users students guardians courses groups enrollments invoices payments receipts ledger_entries)
q="select 'tables='||count(*) from information_schema.tables where table_schema='public'"
q+=" union all select 'immutable_triggers='||count(*) from pg_trigger t join pg_proc p on p.oid=t.tgfoid where not t.tgisinternal and p.proname='forbid_mutation'"
for t in "${TABLES[@]}"; do q+=" union all select '$t='||count(*) from $t where created_at <= '$SNAP'"; done
q+=" union all select 'audit_logs='||count(*) from audit_logs where at <= '$SNAP'"
q+=" union all select 'payments_sum='||coalesce(sum(amount),0) from payments where created_at <= '$SNAP'"
q+=" union all select 'ledger_sum='||coalesce(sum(amount),0) from ledger_entries where created_at <= '$SNAP'"
D="$(docker exec "$CT" psql -U postgres -d drill -At -c "$q" | sort)"
P="$(docker exec -e PGOPTIONS='-c default_transaction_read_only=on' "$PROD_CT" \
  psql -U "$PROD_USER" -d "$PROD_DB" -At -c "$q" | sort)"
DIFF="$(diff <(echo "$P") <(echo "$D") || true)"
OK=true
[[ -z "$DIFF" ]] || OK=false
[[ "$D" == *"immutable_triggers=0"* ]] && OK=false

echo "snapshot=$SNAP"; echo "--- tiklangan baza ---"; echo "$D"
[[ -z "$DIFF" ]] || { echo "--- FARQ (prod < >tiklangan) ---"; echo "$DIFF"; }
echo "{\"snapshot\":\"$SNAP\",\"restore_seconds\":$RESTORE_S,\"total_seconds\":$(( $(date +%s) - T0 )),\"ok\":$OK}"
[[ "$OK" == true ]]
