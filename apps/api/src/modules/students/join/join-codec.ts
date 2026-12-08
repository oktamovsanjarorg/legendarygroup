/**
 * T-229: bot tugmasi `callback_data` ≤ 64 bayt — UUID'lar base64url (22 belgi) bilan siqiladi.
 * `jr:l:<soʻrov>:<oʻquvchi>` — bogʻlash, `jr:g:<soʻrov>:<guruh>` — guruhga yangi oʻquvchi,
 * `jr:x:<soʻrov>` — rad etish.
 */
export type JoinAction =
  | { op: 'link'; requestId: string; studentId: string }
  | { op: 'group'; requestId: string; groupId: string }
  | { op: 'reject'; requestId: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export function packId(uuid: string): string {
  return Buffer.from(uuid.replaceAll('-', ''), 'hex').toString('base64url');
}

export function unpackId(s: string): string | null {
  if (!/^[A-Za-z0-9_-]{22}$/.test(s)) return null;
  const hex = Buffer.from(s, 'base64url').toString('hex');
  const id = `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  return UUID.test(id) ? id : null;
}

export const joinData = {
  link: (req: string, student: string) => `jr:l:${packId(req)}:${packId(student)}`,
  group: (req: string, group: string) => `jr:g:${packId(req)}:${packId(group)}`,
  reject: (req: string) => `jr:x:${packId(req)}`,
};

export function parseJoinData(data: string): JoinAction | null {
  const [tag, op, a, b] = data.split(':');
  if (tag !== 'jr') return null;
  const requestId = a ? unpackId(a) : null;
  if (!requestId) return null;
  if (op === 'x' && b === undefined) return { op: 'reject', requestId };
  const other = b ? unpackId(b) : null;
  if (!other) return null;
  if (op === 'l') return { op: 'link', requestId, studentId: other };
  if (op === 'g') return { op: 'group', requestId, groupId: other };
  return null;
}

/**
 * T-232: avtomatik ulanishni tuzatish (ustozga «botga ulandi» xabaridagi tugmalar).
 * `jf:u:<ota-ona>` — ota-ona ulanishini bekor qilish, `jf:s:<ota-ona>:<oʻquvchi>` — bu oʻquvchining
 * oʻzi edi, `jf:x:<oʻquvchi>` — oʻquvchi ulanishini bekor qilish, `jf:g:<oʻquvchi>` — bu ota-onasi edi.
 */
export type FamilyFix =
  | { op: 'undoGuardian'; guardianId: string }
  | { op: 'guardianIsStudent'; guardianId: string; studentId: string }
  | { op: 'undoStudent'; studentId: string }
  | { op: 'studentIsGuardian'; studentId: string };

export const familyData = {
  undoGuardian: (g: string) => `jf:u:${packId(g)}`,
  guardianIsStudent: (g: string, s: string) => `jf:s:${packId(g)}:${packId(s)}`,
  undoStudent: (s: string) => `jf:x:${packId(s)}`,
  studentIsGuardian: (s: string) => `jf:g:${packId(s)}`,
};

export function parseFamilyData(data: string): FamilyFix | null {
  const [tag, op, a, b] = data.split(':');
  const id = tag === 'jf' && a ? unpackId(a) : null;
  if (!id) return null;
  if (op === 's') {
    const studentId = b ? unpackId(b) : null;
    return studentId ? { op: 'guardianIsStudent', guardianId: id, studentId } : null;
  }
  if (b !== undefined) return null;
  if (op === 'u') return { op: 'undoGuardian', guardianId: id };
  if (op === 'x') return { op: 'undoStudent', studentId: id };
  if (op === 'g') return { op: 'studentIsGuardian', studentId: id };
  return null;
}
