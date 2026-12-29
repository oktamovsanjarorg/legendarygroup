import { miniappMessages as t, normalizeUz } from '@lg/i18n';
import { EmptyState, ListItem, SearchField, Section } from '@lg/ui-tg';
import { SearchX } from 'lucide-react';
import { StudentTags, studentLine } from './student-tags.js';

export interface StudentHit {
  id: string;
  code: string;
  name: string;
  phone: string;
  groups: readonly string[];
  debt: bigint;
  /** T-187: bugungi fani (ro'yxatda «Fan bo'yicha» bo'limi). */
  course?: string | null;
  /** Roʻyxat teglari (kartani ochmasdan): muzlatilgan, bot, ota-ona boti, oy davomati. */
  frozen?: boolean;
  telegram?: boolean;
  guardianTelegram?: boolean;
  month?: { absent: number; late: number } | null;
}

/**
 * Lokal filtr (maket va kichik ro'yxat uchun; server qidiruvi ham shu qoidada — CLAUDE.md
 * "Qidiruv"): `oʻ`/`o'`/`o‘` bir xil, katta-kichik harf farqsiz; telefon — faqat raqamlar.
 */
export function matchStudents(query: string, all: readonly StudentHit[]): StudentHit[] {
  const q = normalizeUz(query.trim());
  if (q.length < 2) return [];
  const digits = query.replace(/\D/g, '');
  return all.filter(
    (s) =>
      normalizeUz(s.name).includes(q) ||
      s.code.toLowerCase() === q ||
      (digits.length >= 4 && s.phone.replace(/\D/g, '').includes(digits)),
  );
}

interface Props {
  /** Sarlavha (standart — «Qidiruv»; to'lov uchun — «Kimdan to'lov?»). */
  title?: string;
  query: string;
  results: readonly StudentHit[];
  onQuery: (q: string) => void;
  onOpen: (s: StudentHit) => void;
}

/** MS-04 Qidiruv: ism / telefon / ID. */
export function SearchView({ title = t.search.title, query, results, onQuery, onOpen }: Props) {
  const short = query.trim().length < 2;
  return (
    <main className="flex flex-col gap-3 px-3.5 pt-3 pb-3">
      <h1 className="px-1 text-2xl font-bold text-text">{title}</h1>
      <SearchField
        value={query}
        placeholder={t.search.placeholder}
        clearLabel={t.attendance.cancel}
        onChange={onQuery}
      />
      {short ? (
        <p className="px-1 text-sm text-text-muted">{t.search.hint}</p>
      ) : results.length === 0 ? (
        <EmptyState
          title={t.search.notFound}
          hint={t.search.notFoundHint}
          action={<SearchX className="size-6 text-text-muted" aria-hidden />}
        />
      ) : (
        <Section>
          {results.map((s) => (
            <ListItem
              key={s.id}
              title={s.name}
              subtitle={studentLine(s)}
              meta={<StudentTags s={s} />}
              chevron
              onClick={() => onOpen(s)}
            />
          ))}
        </Section>
      )}
    </main>
  );
}
