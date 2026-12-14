-- Tungi ReportsCron `REFRESH MATERIALIZED VIEW mv_monthly_revenue` ni ilova roli (lg_app) bilan bajaradi.
-- View egasi lg_owner, REFRESH esa faqat egaga yoki MAINTAIN huquqi borga ruxsat (PostgreSQL 17+).
-- Prod'da har kecha "permission denied for materialized view mv_monthly_revenue" xatosi chiqardi.
GRANT MAINTAIN ON "mv_monthly_revenue" TO lg_app;
