#!/usr/bin/env bash
# monitor.sh API alert qoidalari sinovi: soxta docker/curl/df, vaqtinchalik holat papkasi.
#   bash infra/scripts/monitor_test.sh
set -uo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
mkdir -p "$TMP/bin" "$TMP/state"

cat >"$TMP/bin/docker" <<'S'
#!/usr/bin/env bash
[[ "$1" == logs ]] && cat "$FAKE_LOG"
exit 0
S
printf '#!/usr/bin/env bash\necho 200\n' >"$TMP/bin/curl"
printf '#!/usr/bin/env bash\necho Use%%; echo 10%%\n' >"$TMP/bin/df"
chmod +x "$TMP/bin/"*

# logs <soni> <ms> [status]: api-stats.py o'qiydigan pino qatorlari.
logs() {
  local i
  : >"$TMP/api.log"
  for ((i = 0; i < $1; i++)); do
    echo "{\"msg\":\"incoming request\",\"requestId\":\"r$i\",\"req\":{\"method\":\"GET\",\"url\":\"/api/x\"}}"
    echo "{\"msg\":\"request completed\",\"requestId\":\"r$i\",\"res\":{\"statusCode\":${3:-200}},\"responseTime\":$2}"
  done >>"$TMP/api.log"
}
run() {
  OUT="$(PATH="$TMP/bin:$PATH" FAKE_LOG="$TMP/api.log" ENV_FILE=/nonexistent STATE_DIR="$TMP/state" \
    HEALTH_URL=http://fake APP_DOMAIN='' SITE_DOMAIN='' LOG_ALERTS_ENABLED=0 TELEGRAM_BOT_TOKEN='' \
    bash "$HERE/monitor.sh" 2>&1)"
}
FAILED=0
expect() { # expect <nom> <regex yoki bo'sh=hech narsa chiqmasin>
  if { [[ -z "$2" && -z "$OUT" ]] || { [[ -n "$2" ]] && grep -qE "$2" <<<"$OUT"; }; }; then
    echo "ok   $1"
  else
    echo "FAIL $1: ${OUT:-(chiqish yoʻq)}"
    FAILED=1
  fi
}
reset() { rm -rf "$TMP/state"; }

reset
logs 30 1500; run; expect "p95: 1-marta jim" ""
logs 30 1500; run; expect "p95: 2-marta alert" "🚨.*p95 = 1500 ms \(2 marta"
logs 5 100; run; expect "p95: kam so'rovda tiklandi demaydi" ""
logs 0 0; run; expect "0 so'rovda jim" ""
logs 30 200; run; expect "p95: normal — tiklandi" "✅.*p95 normal \(200 ms\)"

reset
logs 30 1500; run
logs 19 100; run
logs 30 1500; run; expect "p95: kam so'rov sanoqni buzmaydi" "🚨.*p95"

reset
logs 30 1500; run
logs 30 200; run
logs 30 1500; run; expect "p95: orada normal — sanoq qaytadan" ""

reset
logs 30 1500; run
echo "1 $(($(date +%s) - 1900))" >"$TMP/state/monitor/apip95.fail"
run; expect "p95: 30 daqiqadan eski sanoq eskirgan" ""

reset
logs 30 100 500; run; expect "5xx: 1-martadayoq alert" "🚨.*5xx: 30/30"
logs 0 0; run; expect "5xx: 0 so'rovda tiklandi demaydi" ""
logs 5 100; run; expect "5xx: normal — tiklandi" "✅.*5xx normal \(0/5\)"

exit "$FAILED"
