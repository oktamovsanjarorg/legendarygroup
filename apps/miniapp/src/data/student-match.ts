import { normalizePhone, type StudentListRow } from '@lg/contracts';
import { normalizeUz } from '@lg/i18n';
import { useQuery } from '@tanstack/react-query';
import { useDeferredValue } from 'react';
import { useApi } from './deps.js';

/**
 * 45-band (mijoz: «bitta bola ikki guruhga keladi — ismni ikki marta kiritamizmi?»): yangi
 * oʻquvchi formasida bazadagi xuddi shu oʻquvchi — ism toʻliq mos (registr/apostrofsiz) yoki
 * oʻquvchining OʻZ telefoni mos. Ota-ona telefoni hisobga olinmaydi (aka-uka/opa-singil).
 */
export function matchExisting(
  rows: readonly StudentListRow[],
  fullName: string,
  phone: string,
): StudentListRow[] {
  const name = normalizeUz(fullName.trim());
  const ph = normalizePhone(phone);
  const seen = new Set<string>();
  return rows.filter((r) => {
    const hit =
      (name.length >= 5 && normalizeUz(r.fullName) === name) || (ph !== null && r.phone === ph);
    if (!hit || seen.has(r.id)) return false;
    seen.add(r.id);
    return true;
  });
}

/** Ism (≥ 5 harf) yoki toʻgʻri telefon kiritilganda bazadan qidiradi (yozish tugashini kutib). */
export function useExistingStudents(fullName: string, phone: string) {
  const api = useApi();
  const name = useDeferredValue(fullName.trim());
  const ph = normalizePhone(useDeferredValue(phone)) ?? '';
  const terms = [name.length >= 5 ? name : '', ph].filter(Boolean);
  return useQuery({
    queryKey: ['students', 'match', ...terms],
    enabled: terms.length > 0,
    staleTime: 60_000,
    queryFn: async () => {
      const pages = await Promise.all(
        terms.map((q) =>
          api.request<{ items: StudentListRow[] }>(`/students?q=${encodeURIComponent(q)}&limit=10`),
        ),
      );
      return matchExisting(
        pages.flatMap((p) => p.items),
        name,
        ph,
      );
    },
  });
}
