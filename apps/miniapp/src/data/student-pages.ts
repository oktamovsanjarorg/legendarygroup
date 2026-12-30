import type {
  AttendanceMonthItem,
  StudentListResult,
  StudentListRow,
  StudentSort,
} from '@lg/contracts';
import type { useApi } from './deps.js';

type Api = ReturnType<typeof useApi>;
/** Server bir soʻrovda beradigan eng koʻp qator. */
const PAGE = 100;

/** Roʻyxatning hammasi (server faqat koʻrish mumkin boʻlganlarni beradi). */
export async function allStudents(
  api: Api,
  o: { sort: StudentSort; status: 'active' | 'archived' },
): Promise<StudentListRow[]> {
  const out: StudentListRow[] = [];
  let cursor: string | null = null;
  do {
    const p: URLSearchParams = new URLSearchParams({
      limit: String(PAGE),
      ...o,
      ...(cursor ? { cursor } : {}),
    });
    const r: StudentListResult = await api.request<StudentListResult>(`/students?${p}`);
    out.push(...r.items);
    cursor = r.nextCursor;
  } while (cursor);
  return out;
}

/** Shu oyda kelmagan darslari, 100 tadan; olinmasa — son yozilmaydi, roʻyxat ishlayveradi. */
export async function absences(api: Api, ids: readonly string[]): Promise<Map<string, number>> {
  const chunks = Array.from({ length: Math.ceil(ids.length / PAGE) }, (_, i) =>
    ids.slice(i * PAGE, (i + 1) * PAGE),
  );
  const lists = await Promise.all(
    chunks.map((c) =>
      api
        .request<{ items: AttendanceMonthItem[] }>(`/attendance/month-summary?ids=${c.join(',')}`)
        .then((r) => r.items)
        .catch(() => []),
    ),
  );
  return new Map(lists.flat().map((i) => [i.studentId, i.absent]));
}

/** «9-A matematika» → «9-A», «Kimyo (1-guruh)» → «1-guruh»; raqamli boʻlagi yoʻq — toʻliq nomi. */
const shortName = (name: string): string =>
  name.split(/[\s(),—–]+/).find((w) => /\d/.test(w) && /\p{L}/u.test(w)) ?? name;

/** Guruhlarning qisqa nomi, tartibi oʻsha; ikkitasida bir xil chiqsa — toʻliq nomi. */
export function shortNames(names: readonly string[]): string[] {
  const shorts = names.map(shortName);
  return shorts.map((s, i) => (shorts.filter((x) => x === s).length > 1 ? (names[i] ?? s) : s));
}
