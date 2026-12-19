#!/usr/bin/env python3
"""S-04 (Q-11 a): pino loglaridan (stdin) xatolarni texnik chatga yig'ish.

Kirish: `docker logs` qatorlari, har biri "<servis>\t<json>" ko'rinishida (monitor.sh qo'shadi).
Yig'iladi: level >= 50 (error/fatal) yoki `alert: true`. Barmoq izi = servis + xabar + xato turi
(sonlar, UUID va uzun raqamlar — telefon — yashiriladi).
  - YANGI turdagi xato (oxirgi 7 kunda ko'rinmagan) — darhol xabar;
  - takrorlanishi — faqat sanaladi, kuniga bir marta (Toshkent 09:00 dan keyin) yig'ma xabar.
Demak bir xil xato soatiga bir martadan ko'p kelmaydi. Holat: --state JSON fayl.
Chiqish: xabarlar stdout'ga, har biri NUL bilan tugaydi.
"""
import argparse
import json
import re
import sys
import time

FORGET_AFTER = 7 * 86400
TASHKENT = 5 * 3600
DIGEST_HOUR = 9
UUID = re.compile(r'[0-9a-fA-F]{8}(?:-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}')
DIGITS = re.compile(r'\d+')
LONG_DIGITS = re.compile(r'\d{7,}')


def is_error(r):
    lvl = r.get('level')
    if isinstance(lvl, str):
        lvl = {'fatal': 60, 'error': 50}.get(lvl.lower(), 0)
    return bool(r.get('alert')) or (isinstance(lvl, int) and lvl >= 50)


def describe(r):
    msg = str(r.get('msg') or r.get('message') or '?')
    err = r.get('err') if isinstance(r.get('err'), dict) else {}
    kind = str(err.get('type') or '')
    detail = str(err.get('message') or '').splitlines()[0] if err.get('message') else ''
    return msg, kind, detail


def clean(text, limit):
    return LONG_DIGITS.sub('#', text)[:limit]


def fingerprint(service, msg, kind):
    base = DIGITS.sub('N', UUID.sub('ID', f'{service}|{msg}|{kind}'))
    return base[:160]


def parse(lines):
    for line in lines:
        service, _, raw = line.partition('\t')
        try:
            r = json.loads(raw)
        except ValueError:
            continue
        if isinstance(r, dict) and is_error(r):
            t = r.get('time')
            t = t / 1000 if isinstance(t, (int, float)) and t > 1e11 else t
            yield service, r, (t if isinstance(t, (int, float)) else None)


def run(lines, state, now):
    out = []
    seen = state.setdefault('seen', {})
    since = state.get('last_ts', 0)
    newest = since
    for fp in [k for k, v in seen.items() if now - v['last'] > FORGET_AFTER]:
        del seen[fp]
    for service, r, t in parse(lines):
        if t is not None and t <= since:
            continue
        newest = max(newest, t or 0)
        msg, kind, detail = describe(r)
        fp = fingerprint(service, msg, kind)
        entry = seen.get(fp)
        if entry is None:
            seen[fp] = {'last': now, 'count': 0, 'title': clean(f'{service}: {msg}', 100)}
            head = f'🆕 LG prod: yangi xato — {service}\n{clean(msg, 120)}'
            extra = clean(' '.join(x for x in (kind, detail) if x), 160)
            out.append(head + (f'\n{extra}' if extra else ''))
        else:
            entry['last'] = now
            entry['count'] += 1
    state['last_ts'] = newest or now
    local = time.gmtime(now + TASHKENT)
    today = time.strftime('%Y-%m-%d', local)
    if local.tm_hour >= DIGEST_HOUR and state.get('digest_day') != today:
        state['digest_day'] = today
        rows = sorted(((v['count'], v['title']) for v in seen.values() if v['count']), reverse=True)
        for v in seen.values():
            v['count'] = 0
        if rows:
            body = '\n'.join(f'{c}× {title}' for c, title in rows[:10])
            out.append(f'📋 LG prod: kunlik takroriy xatolar\n{body}')
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--state', required=True)
    args = ap.parse_args()
    try:
        with open(args.state) as f:
            state = json.load(f)
    except (OSError, ValueError):
        state = {}
    for msg in run(sys.stdin, state, time.time()):
        sys.stdout.write(msg + '\0')
    with open(args.state, 'w') as f:
        json.dump(state, f)


if __name__ == '__main__':
    main()
