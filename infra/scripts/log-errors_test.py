"""S-04: `python3 infra/scripts/log-errors_test.py` — xato yig'ish qoidalari."""
import json
import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(__file__))
import importlib.util

spec = importlib.util.spec_from_file_location('log_errors', os.path.join(os.path.dirname(__file__), 'log-errors.py'))
le = importlib.util.module_from_spec(spec)
spec.loader.exec_module(le)

NOW = 1797642000  # 2026-12-19 01:00 UTC = 06:00 Toshkent (yig'madan oldin)
MORNING = NOW + 4 * 3600  # 10:00 Toshkent


def line(msg, t, level=50, service='api', **extra):
    return f'{service}\t' + json.dumps({'level': level, 'time': int(t * 1000), 'msg': msg, **extra})


class LogErrors(unittest.TestCase):
    def test_new_error_is_sent_immediately_once(self):
        st = {}
        out = le.run([line('Boom 123', NOW - 10)], st, NOW)
        self.assertEqual(len(out), 1)
        self.assertIn('yangi xato', out[0])
        again = le.run([line('Boom 456', NOW + 100)], st, NOW + 300)
        self.assertEqual(again, [])  # raqam boshqa, tur bir xil — takror

    def test_info_ignored_alert_true_taken(self):
        st = {}
        out = le.run([line('ok', NOW, level=30), line('Job dead-letter', NOW, level=40, alert=True)], st, NOW)
        self.assertEqual(len(out), 1)

    def test_old_lines_not_resent(self):
        st = {}
        le.run([line('X', NOW - 10)], st, NOW)
        st['seen'] = {}
        self.assertEqual(le.run([line('X', NOW - 10)], st, NOW + 300), [])

    def test_daily_digest_once(self):
        st = {}
        le.run([line('X', NOW - 10)], st, NOW)
        le.run([line('X', NOW + 10), line('X', NOW + 20)], st, NOW + 300)
        d = le.run([], st, MORNING)
        self.assertEqual(len(d), 1)
        self.assertIn('2× api: X', d[0])
        self.assertEqual(le.run([], st, MORNING + 300), [])

    def test_phone_masked(self):
        out = le.run([line('fail', NOW, err={'type': 'Error', 'message': 'tel 998901234567'})], {}, NOW)
        self.assertNotIn('998901234567', out[0])

    def test_forgotten_after_week(self):
        st = {}
        le.run([line('X', NOW - 10)], st, NOW)
        later = NOW + 8 * 86400
        self.assertEqual(len(le.run([line('X', later - 5)], st, later)), 1)


if __name__ == '__main__':
    unittest.main()
