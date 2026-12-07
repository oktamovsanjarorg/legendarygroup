import { miniappMessages } from '@lg/i18n';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC = join(import.meta.dirname, '../..');
const ACTION = /action: '([a-z_.]+)'/g;

/** Testdan tashqari manbalardagi barcha qat'iy audit amallari. */
function actionsInSource(): string[] {
  const found = new Set<string>();
  for (const f of readdirSync(SRC, { recursive: true, encoding: 'utf8' })) {
    if (!f.endsWith('.ts') || f.includes('.test.')) continue;
    for (const m of readFileSync(join(SRC, f), 'utf8').matchAll(ACTION)) found.add(m[1] ?? '');
  }
  return [...found].sort();
}

describe('MS-33 audit amallari nomi', () => {
  it('har yozilgan amalning oʻzbekcha nomi bor (kod xom koʻrinmaydi)', () => {
    const labels: Record<string, string> = miniappMessages.auditActions;
    const actions = actionsInSource();
    expect(actions.length).toBeGreaterThan(50);
    expect(actions.filter((a) => !labels[a])).toEqual([]);
  });
});
