import type { ChatInboxRow, ChatTag } from '@lg/contracts';
import { normalizeUz } from '@lg/i18n';

export type Folder = 'all' | 'unread' | 'students' | 'parents' | 'undelivered';
export type InboxSort = 'recent' | 'name';

export interface InboxFilter {
  folder: Folder;
  /** `''` — hamma guruhlar. */
  groupId: string;
  /** Tanlangan teglarning biri mos kelsa bas. */
  tags: ChatTag[];
  sort: InboxSort;
}

export const EMPTY_FILTER: InboxFilter = { folder: 'all', groupId: '', tags: [], sort: 'recent' };

const inFolder: Record<Folder, (x: ChatInboxRow) => boolean> = {
  all: () => true,
  unread: (x) => x.unread > 0,
  students: (x) => x.role === 'student',
  parents: (x) => x.role === 'guardian',
  undelivered: (x) => x.problem,
};

/** Filtr oynasidagi tanlov bormi (papka bunga kirmaydi). */
export const isFiltered = (f: InboxFilter): boolean =>
  f.groupId !== '' || f.tags.length > 0 || f.sort !== 'recent';

/** Roʻyxatdagi qator kaliti: akkaunt yoki (ulanmaganda) oʻquvchi. */
export const personKey = (x: ChatInboxRow): string => x.userId ?? `s:${x.studentId}`;

export const toggled = <T>(list: readonly T[], value: T): T[] =>
  list.includes(value) ? list.filter((v) => v !== value) : [...list, value];

export const byName = (a: ChatInboxRow, b: ChatInboxRow): number =>
  a.name.localeCompare(b.name, 'uz');

/** Oxirgi xabari yangisi tepada; yozishmasi yoʻqlar — pastda, ism boʻyicha. */
const byRecent = (a: ChatInboxRow, b: ChatInboxRow): number =>
  (b.last?.at ?? '').localeCompare(a.last?.at ?? '') || byName(a, b);

/** Ulanmagan oʻquvchi (yozib boʻlmaydi) faqat «ulanmagan» tegi tanlanganda chiqadi. */
export function filterInbox(items: readonly ChatInboxRow[], f: InboxFilter): ChatInboxRow[] {
  return items
    .filter(
      (x) =>
        (x.userId !== null || f.tags.includes('unlinked')) &&
        inFolder[f.folder](x) &&
        (!f.groupId || x.groupIds.includes(f.groupId)) &&
        (f.tags.length === 0 || f.tags.some((t) => x.tags.includes(t))),
    )
    .sort(f.sort === 'name' ? byName : byRecent);
}

/**
 * Qidiruv — papka va filtrdan qatʼi nazar hamma odamdan. Ism, farzand va guruh shu yerda topiladi;
 * `remote` — server topganlari (telefon raqami boʻyicha).
 */
export function searchInbox(
  items: readonly ChatInboxRow[],
  query: string,
  groupName: (id: string) => string | undefined,
  remote: ReadonlySet<string>,
): ChatInboxRow[] {
  const words = normalizeUz(query).split(/\s+/).filter(Boolean);
  const hay = (x: ChatInboxRow) =>
    normalizeUz([x.name, ...x.children, ...x.groupIds.map((id) => groupName(id) ?? '')].join(' '));
  return items
    .filter((x) => {
      if (x.userId !== null && remote.has(x.userId)) return true;
      const text = hay(x);
      return words.every((w) => text.includes(w));
    })
    .sort(byRecent);
}
