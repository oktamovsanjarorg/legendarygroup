#!/usr/bin/env bash
# ==============================================================================
# Legendary Group — prod holati hisoboti (faqat o'qish; T-021). VPS'da `lgdeploy` sifatida:
#
#   ssh lg bash -s < infra/scripts/vps/report.sh     (Actions: ops-prod-report.yml)
#
# SQL `BEGIN READ ONLY … ROLLBACK` ichida (hech narsa yozilmaydi) va xotira/disk.
# Chiqishda faqat yig'indilar — ism, telefon yo'q (log GitHub'da qoladi, PII taqiqlangan).
# ==============================================================================
set -euo pipefail

echo "== Server: $(uname -m), $(nproc) CPU"
free -m
df -h / | tail -1
echo "== Konteynerlar xotirasi"
docker stats --no-stream --format '{{.Name}} {{.MemUsage}} {{.CPUPerc}}' | grep '^lg-prod'
set -a
# shellcheck source=/dev/null
source /etc/lg/production.env
set +a
docker exec -i lg-prod-postgres-1 psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -v ON_ERROR_STOP=1 -X -q <<'SQLEOF'
BEGIN READ ONLY;
\echo '== Qarz (BR-20: ledger yig''indisi > 0)'
SELECT count(*) AS qarzdorlar, coalesce(sum(b), 0) AS jami_qarz
  FROM (SELECT student_id, sum(amount) b FROM ledger_entries GROUP BY 1) s WHERE b > 0;
\echo '== Avans (ledger yig''indisi < 0)'
SELECT count(*) AS avansli, coalesce(-sum(b), 0) AS jami_avans
  FROM (SELECT student_id, sum(amount) b FROM ledger_entries GROUP BY 1) s WHERE b < 0;
\echo '== Oylar bo''yicha to''lanmagan qoldiq'
SELECT i.period, count(DISTINCT i.student_id) AS oquvchi,
       sum(greatest(il.amount - coalesce((SELECT sum(pa.amount) FROM payment_allocations pa
             WHERE pa.invoice_line_id = il.id
               AND NOT EXISTS (SELECT 1 FROM payments r WHERE r.reversal_of = pa.payment_id)), 0), 0))
         AS qoldiq
  FROM invoice_lines il JOIN invoices i ON i.id = il.invoice_id
 WHERE i.status <> 'void' AND il.amount > 0
 GROUP BY 1 ORDER BY 1;
\echo '== To''lovlar'
SELECT method, count(*) AS soni, sum(amount) AS summa FROM payments GROUP BY 1 ORDER BY 1;
\echo '== O''quvchilar'
SELECT count(*) FILTER (WHERE archived_at IS NULL) AS faol, count(*) AS jami FROM students;
\echo '== Ota-onasi botda boʻlgan oʻquvchilar (F-01: haftalik son)'
SELECT count(*) FILTER (WHERE EXISTS (SELECT 1 FROM student_guardians sg
         JOIN guardians g ON g.id = sg.guardian_id
        WHERE sg.student_id = s.id AND g.user_id IS NOT NULL)) AS ota_ona_ulangan,
       count(*) AS faol_oquvchi
  FROM students s WHERE s.archived_at IS NULL;
\echo '== Foydalanish (30 kun, audit): rol × amal — UX menyu tartibi uchun'
SELECT coalesce(actor_role, 'tizim') AS rol, action AS amal, count(*) AS soni,
       count(DISTINCT actor_id) AS kishi
  FROM audit_logs WHERE at > now() - interval '30 days'
 GROUP BY 1, 2 HAVING count(*) >= 3 ORDER BY 1, 3 DESC;
\echo '== Faol foydalanuvchilar (30 kun, kirish bo''yicha)'
SELECT coalesce(actor_role, '-') AS rol, count(DISTINCT actor_id) AS kishi, count(*) AS kirish
  FROM audit_logs WHERE action = 'auth.login' AND at > now() - interval '30 days' GROUP BY 1 ORDER BY 2 DESC;
ROLLBACK;
SQLEOF
