#!/usr/bin/env python3
"""T-016 (06 §6): API pino loglaridan (stdin) 5xx ulushi va p95 javob vaqti.

`incoming request` (url) va `request completed` (status, vaqt) requestId bo'yicha bog'lanadi;
/api/health/* so'rovlari hisobga olinmaydi. Chiqish: 1-qator "<jami> <5xx> <p95_ms>", keyin eng ko'p
5xx bergan 3 tagacha endpoint: "<soni>× <method> <path>" (query'siz, path'dagi ID'lar ":id").
"""
import json
import math
import re
import sys
from collections import Counter

ID_SEGMENT = re.compile(r'/(?:\d+|[0-9a-fA-F]{8}(?:-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12})(?=/|$)')


def endpoint(req):
    path = (req.get('url') or '').split('?', 1)[0]
    return f"{req.get('method', '?')} {ID_SEGMENT.sub('/:id', path)[:80]}"


urls, endpoints, done = {}, {}, []
for line in sys.stdin:
    try:
        r = json.loads(line)
    except ValueError:
        continue
    rid = r.get('requestId')
    if r.get('msg') == 'incoming request':
        req = r.get('req') or {}
        urls[rid] = req.get('url', '')
        endpoints[rid] = endpoint(req)
    elif r.get('msg') == 'request completed':
        done.append((rid, (r.get('res') or {}).get('statusCode', 0), r.get('responseTime', 0.0)))

rows = [(rid, s, t) for rid, s, t in done if not urls.get(rid, '').startswith('/api/health')]
failed = [rid for rid, s, _ in rows if s >= 500]
times = sorted(t for _, _, t in rows)
p95 = times[math.ceil(len(times) * 0.95) - 1] if times else 0.0
print(len(rows), len(failed), int(p95))
# `incoming request` qatori oynadan tashqarida qolgan so'rovning endpoint'i noma'lum — ro'yxatga kirmaydi.
for name, count in Counter(endpoints[rid] for rid in failed if rid in endpoints).most_common(3):
    print(f'{count}× {name}')
