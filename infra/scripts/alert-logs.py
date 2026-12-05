#!/usr/bin/env python3
"""T-016: API/worker pino loglaridan (stdin) `alert: true` yozuvlari.

Ilova jiddiy holatni (`dead-letter` job — masalan BR-2 oylik invoice yiqildi) `alert: true` bilan
loglaydi; bu skript ularni monitor.sh uchun bitta qatorga yig'adi. Chiqish: bo'sh (alert yo'q) yoki
"<soni> | <xabar> (<navbat>/<job>); ..." — ko'pi bilan 3 tasi.
"""
import json
import sys

found = []
for line in sys.stdin:
    try:
        r = json.loads(line)
    except ValueError:
        continue
    # Nest ConsoleLogger (json): `logger.error({alert: true, ...}, 'matn')` → maydonlar `message`
    # ichida, matn — `stack`da. Toza pino qatori ham (maydonlar yuqorida, matn `msg`) qo'llanadi.
    body = r.get('message') if isinstance(r.get('message'), dict) else r
    if body.get('alert') is not True:
        continue
    text = r.get('msg') or (r.get('stack') if isinstance(r.get('stack'), str) else None) or '?'
    where = '/'.join(str(body[k]) for k in ('queue', 'jobId') if body.get(k))
    found.append(f"{text}{f' ({where})' if where else ''}"[:200])

if found:
    print(f"{len(found)} | " + '; '.join(found[:3]))
