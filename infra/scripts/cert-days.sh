#!/usr/bin/env bash
# B-05: TLS sertifikatining qolgan kunlari. Ishlatish: cert-days.sh <host> [port]
# Chiqish: butun son (kun). Ulanib bo'lmasa yoki sertifikat o'qilmasa — "-1" va nolga teng bo'lmagan kod.
set -uo pipefail
host="${1:?host kerak}"
port="${2:-443}"
end="$(echo | timeout 15 openssl s_client -connect "${host}:${port}" -servername "$host" 2>/dev/null \
  | openssl x509 -noout -enddate 2>/dev/null | sed 's/^notAfter=//')"
if [[ -z "$end" ]]; then echo -1; exit 1; fi
echo $(( ( $(date -d "$end" +%s) - $(date +%s) ) / 86400 ))
