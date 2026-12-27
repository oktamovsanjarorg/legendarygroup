#!/usr/bin/env bash
# ==============================================================================
# Legendary Group — prod monitoring (T-016, 06 §6). systemd timer har 5 daqiqada (lg-monitor).
#
# Tekshiruvlar: tashqi HTTPS health (Caddy + API + DB/Redis), disk > 80%, konteynerlar ishlayaptimi,
# API 5xx > 2% va p95 > 1 s (api-stats.py, API loglaridan), TLS sertifikati muddati < 14 kun (B-05).
# Alert → Telegram (TELEGRAM_BOT_TOKEN, ALERTS_TELEGRAM_CHAT_ID /etc/lg/production.env dan).
# Bir xil alert — ko'pi bilan soatiga bir marta; tiklanganda "tiklandi" xabari.
# Health, konteynerlar va p95 — 2 marta ketma-ket oshsa/yiqilsa (06 §6; bitta lahzalik holat alert emas).
# ==============================================================================
set -uo pipefail

ENV_FILE="${ENV_FILE:-/etc/lg/production.env}"
STATE="${STATE_DIR:-/var/lib/lg}/monitor"
mkdir -p "$STATE"
# shellcheck source=/dev/null
[[ -f "$ENV_FILE" ]] && source "$ENV_FILE"
HEALTH_URL="${HEALTH_URL:-https://${APP_DOMAIN:-localhost}/api/health/ready}"

send() {
  local text="$1"
  echo "$(date -u +%FT%TZ) $text"
  [[ -n "${TELEGRAM_BOT_TOKEN:-}" && -n "${ALERTS_TELEGRAM_CHAT_ID:-}" ]] || return 0
  curl -fsS -m 10 "https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage" \
    --data-urlencode "chat_id=${ALERTS_TELEGRAM_CHAT_ID}" \
    --data-urlencode "text=${text}" >/dev/null || echo "telegram: yuborilmadi"
}

# alert <kalit> <xabar>: soatiga bir marta; resolve <kalit> <xabar>: faqat avval alert bo'lsa.
alert() {
  local f="$STATE/$1.alert" now
  now="$(date +%s)"
  if [[ ! -f "$f" ]] || (( now - $(cat "$f") >= 3600 )); then
    echo "$now" >"$f"
    send "🚨 LG prod: $2"
  fi
}
resolve() {
  [[ -f "$STATE/$1.alert" ]] || return 0
  rm -f "$STATE/$1.alert"
  send "✅ LG prod: $2"
}

# 1. Health (2 marta ketma-ket).
code="$(curl -s -o /dev/null -m 15 -w '%{http_code}' "$HEALTH_URL" || true)"
if [[ "$code" == "200" ]]; then
  rm -f "$STATE/health.fail"
  resolve health "health tiklandi"
else
  fails=$(( $(cat "$STATE/health.fail" 2>/dev/null || echo 0) + 1 ))
  echo "$fails" >"$STATE/health.fail"
  (( fails >= 2 )) && alert health "health ${fails} marta ketma-ket yiqildi (HTTP ${code:-000})"
fi

# 2. Disk > 80%.
disk="$(df --output=pcent / | tail -1 | tr -dc '0-9')"
if (( disk > 80 )); then alert disk "disk ${disk}% band"; else resolve disk "disk ${disk}%"; fi

# 3. Konteynerlar (docker compose -p lg-prod): ishlamayotgani bo'lsa.
# `migrate` — bir martalik servis (restart: 'no'): `Exited (0)` — normal holat, alert emas;
# faqat nol bo'lmagan kod bilan tugagani (migratsiya yiqilgan) alert.
down="$(docker ps -a --filter label=com.docker.compose.project=lg-prod \
  --format '{{.Names}}|{{.Label "com.docker.compose.service"}}|{{.State}}|{{.Status}}' \
  | awk -F'|' '$3 == "running" { next }
      $2 == "migrate" && $3 == "exited" && $4 ~ /^Exited \(0\)/ { next }
      { print $1 }' | paste -sd, -)"
# Health kabi 2 marta ketma-ket (5 daqiqa oralig'ida): deploy paytida konteynerlar qayta yaratiladi —
# bitta tekshiruv shu lahzaga tushsa, yolg'on alert chiqardi (v0.4.0, 2026-12-15).
if [[ -n "$down" ]]; then
  cfails=$(( $(cat "$STATE/containers.fail" 2>/dev/null || echo 0) + 1 ))
  echo "$cfails" >"$STATE/containers.fail"
  (( cfails >= 2 )) && alert containers "ishlamayotgan konteyner: ${down}"
else
  rm -f "$STATE/containers.fail"
  resolve containers "barcha konteynerlar ishlayapti"
fi
# 4. API: 5xx > 2% va p95 > 1 s (oxirgi 5 daqiqa; kamida 20 so'rov bo'lsa).
# api-stats.py: 1-qator — sonlar, keyingi 3 tagacha qator — eng ko'p 5xx bergan endpoint'lar.
stats="$(docker logs --since 5m lg-prod-api-1 2>&1 | python3 "$(dirname "$0")/api-stats.py")" || true
read -r total errors p95 <<<"${stats:-0 0 0}"
top="$(tail -n +2 <<<"$stats")"
if (( total >= 20 && errors * 100 > total * 2 )); then
  alert api5xx "API 5xx: ${errors}/${total} (5 daq)${top:+$'\n'$top}"
elif (( total > 0 )); then resolve api5xx "API 5xx normal (${errors}/${total})"; fi
# p95 — 2 marta ketma-ket: bitta sekin sahifa ochilishi (parallel so'rovlar to'pi) alert emas.
# 20 dan kam so'rov — ma'lumot yetarli emas: sanoq ham, "tiklandi" ham o'zgarmaydi. Oxirgi sekin
# tekshiruvdan P95_STALE_S o'tgan bo'lsa, eski sanoq hisobga olinmaydi.
P95_STALE_S=1800
if (( total >= 20 )); then
  if (( p95 > 1000 )); then
    now="$(date +%s)"
    read -r pfails since 2>/dev/null <"$STATE/apip95.fail" || { pfails=0; since=0; }
    (( now - since <= P95_STALE_S )) || pfails=0
    pfails=$(( pfails + 1 ))
    echo "$pfails $now" >"$STATE/apip95.fail"
    (( pfails >= 2 )) && alert apip95 "API p95 = ${p95} ms (${pfails} marta ketma-ket, ${total} so'rov)"
  else
    rm -f "$STATE/apip95.fail"
    resolve apip95 "API p95 normal (${p95} ms)"
  fi
fi

# 5. Xato monitoringi (S-04, Q-11 a): level >= error yoki `alert: true` log yozuvlari.
# Yangi turdagi xato — darhol, takrorlari — kuniga bir marta yig'ma (log-errors.py). Shovqin
# bo'lmasligi uchun faqat LOG_ALERTS_ENABLED=1 bo'lganda (B-02 tuzatilgandan keyin yoqiladi).
if [[ "${LOG_ALERTS_ENABLED:-0}" == "1" ]]; then
  for svc in api worker bot; do
    docker logs --since 6m "lg-prod-${svc}-1" 2>&1 | sed "s/^/${svc}\t/"
  done | python3 "$(dirname "$0")/log-errors.py" --state "$STATE/log-errors.json" \
    | while IFS= read -r -d '' msg; do send "$msg"; done
fi

# 6. TLS sertifikat muddati (B-05): Caddy 30 kun qolganda yangilaydi; 14 kunga tushsa — yangilanish o'tmagan.
CERT_WARN_DAYS="${CERT_WARN_DAYS:-14}"
for host in "${APP_DOMAIN:-}" "${SITE_DOMAIN:-}"; do
  [[ -n "$host" ]] || continue
  key="cert-${host//[^a-zA-Z0-9]/_}"
  days="$("$(dirname "$0")/cert-days.sh" "$host")" || days=-1
  if (( days < 0 )); then
    # Ulanish xatosi — health tekshiruvi ushlaydi; bu yerda sertifikat alerti emas.
    continue
  elif (( days < CERT_WARN_DAYS )); then
    alert "$key" "sertifikat ${host}: ${days} kun qoldi — avtomatik yangilanish o'tmagan (runbook: tls-certificates.md)"
  else
    resolve "$key" "sertifikat ${host}: ${days} kun (yangilandi)"
  fi
done
exit 0
