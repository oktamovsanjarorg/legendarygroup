-- T-541 (BR-53): eʼlon qilingan yoki yopilgan onlayn testlar oldingi Rasch hisobida qoladi, ochiqlari yangisiga oʻtadi.
UPDATE "tests" SET "rasch_version" = 1
WHERE "mode" = 'online'
  AND ("status" = 'published' OR ("settings" ->> 'closesAt')::timestamptz <= now());
