#!/usr/bin/env bash
# ==============================================================================
# Legendary Group — prod holati hisoboti (faqat o'qish). GitHub Actions runner'da ishlaydi.
#
#   ssm-report.sh <INSTANCE_ID> <REGION>
#
# Serverda: SQL `BEGIN READ ONLY … ROLLBACK` ichida (hech narsa yozilmaydi) va xotira/disk.
# Chiqishda faqat yig'indilar — ism, telefon yo'q (log GitHub'da qoladi, PII taqiqlangan).
# ==============================================================================
set -euo pipefail

INSTANCE="${1:?INSTANCE_ID}"
REGION="${2:?REGION}"

SQL="$(cat <<'SQLEOF'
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
)"
B64="$(printf '%s\n' "$SQL" | base64 -w0)"

PARAMS="$(jq -n --arg q "$B64" '{
  commands: [
    "set -euo pipefail",
    "echo \"== Server: $(uname -m), $(nproc) CPU\"; free -m; df -h / | tail -1",
    "echo \"== Konteynerlar xotirasi\"; docker stats --no-stream --format \"{{.Name}} {{.MemUsage}} {{.CPUPerc}}\"",
    "set -a; . /etc/lg/production.env; set +a",
    "echo \($q) | base64 -d | docker run --rm -i --network host -e DATABASE_URL postgres:18-alpine psql \"$DATABASE_URL\" -v ON_ERROR_STOP=1 -X -q"
  ],
  executionTimeout: ["300"]
}')"

CMD_ID="$(aws ssm send-command --region "$REGION" --instance-ids "$INSTANCE" \
  --document-name AWS-RunShellScript --comment "lg read-only report" \
  --parameters "$PARAMS" --timeout-seconds 300 --query Command.CommandId --output text)"
echo "SSM buyruq: ${CMD_ID}"

status=Pending
for _ in $(seq 1 60); do
  status="$(aws ssm get-command-invocation --region "$REGION" --command-id "$CMD_ID" \
    --instance-id "$INSTANCE" --query Status --output text 2>/dev/null || echo Pending)"
  case "$status" in Success|Failed|Cancelled|TimedOut|Undeliverable|Terminated) break ;; esac
  sleep 5
done

out() {
  aws ssm get-command-invocation --region "$REGION" --command-id "$CMD_ID" \
    --instance-id "$INSTANCE" --query "$1" --output text
}
REPORT="$(out StandardOutputContent)"
echo "$REPORT"
echo "::group::Server stderr"; out StandardErrorContent; echo "::endgroup::"
{ echo '### Prod hisoboti (faqat oʻqish)'; echo '```'; echo "$REPORT"; echo '```'; } >> "${GITHUB_STEP_SUMMARY:-/dev/null}"
echo "Holat: ${status}"
[[ "$status" == "Success" ]]
