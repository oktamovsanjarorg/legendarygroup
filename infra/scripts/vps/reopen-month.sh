#!/usr/bin/env bash
# T-525 (BR-39): yopilgan joriy oyni qayta ochish — `ops-reopen-month.yml` SSH orqali chaqiradi.
#   bash -s <PERIOD> <DUE> <FULL|-> <SKIP|-> [EXPECTED]
# EXPECTED yo'q — faqat ko'rib chiqish. EXPECTED bor — avval backup, keyin yozish.
set -euo pipefail

PERIOD="${1:?PERIOD}" DUE="${2:?DUE}" FULL="${3:?FULL}" SKIP="${4:?SKIP}" EXPECTED="${5:-}"
[[ "$PERIOD" =~ ^[0-9]{4}-[0-9]{2}$ && "$DUE" =~ ^[0-9]{4}-[0-9]{2}-[0-9]{2}$ ]] || { echo "Sana xato" >&2; exit 1; }
[[ "$FULL" == "-" || "$FULL" =~ ^[0-9]+(,[0-9]+)*$ ]] || { echo "FULL xato" >&2; exit 1; }
[[ "$SKIP" == "-" || "$SKIP" =~ ^[0-9]+(,[0-9]+)*$ ]] || { echo "SKIP xato" >&2; exit 1; }
[[ "$EXPECTED" =~ ^[0-9]*$ ]] || { echo "EXPECTED xato" >&2; exit 1; }

cd /opt/lg/current
LG_TAG="$(cat /var/lib/lg/production.current_tag)"
export LG_TAG
args=(billing:reopen-month --period "$PERIOD" --due "$DUE")
[[ "$FULL" == "-" ]] || args+=(--full "$FULL")
[[ "$SKIP" == "-" ]] || args+=(--skip "$SKIP")
if [[ -n "$EXPECTED" ]]; then
  infra/scripts/vps/backup.sh predeploy </dev/null
  args+=(--expected "$EXPECTED" --reason "${PERIOD} oyi qayta ochildi: egasi topshirigʻi (T-525)")
fi
docker compose --env-file /etc/lg/production.env -f compose.prod.yml -f compose.vps.yml \
  run --rm --no-deps -T migrate node dist/cli.js "${args[@]}" </dev/null
