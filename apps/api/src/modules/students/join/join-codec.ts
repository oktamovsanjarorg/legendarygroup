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
