import { barTone, type IconTone } from '@lg/ui-tg';

/** Guruh ranglari: nomi boʻyicha tartibda — bir guruh jadvalda va natijalarda bir xil rangda. */
export function groupTones(
  groups: readonly { id: string; name: string }[],
): ReadonlyMap<string, IconTone> {
  const names = new Map(groups.map((g) => [g.id, g.name]));
  return new Map(
    [...names]
      .sort(([, a], [, b]) => a.localeCompare(b, 'uz', { numeric: true }))
      .map(([id], i) => [id, barTone(i)]),
  );
}
