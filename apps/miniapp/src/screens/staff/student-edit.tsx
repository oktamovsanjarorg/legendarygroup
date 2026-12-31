import type { StudentDetail } from '@lg/contracts';
import { formatPhone, formatYmd, miniappMessages as t } from '@lg/i18n';
import { Section } from '@lg/ui-tg';
import type { InfoItem } from './form-kit.js';

const c = t.staffProfile;
const h = t.studentHome;

const Cell = ({ label, value }: InfoItem) => (
  <div className="flex min-w-0 flex-col">
    <dd className="leading-snug font-semibold break-words text-text">{value}</dd>
    <dt className="order-1 text-sm text-text-muted">{label}</dt>
  </div>
);

const filled = (items: readonly InfoItem[]) => items.filter((i) => Boolean(i.value));

/** Kartadagi shaxsiy maʼlumotlar: qisqasi ikki ustunda, uzuni toʻliq qatorda; boʻshi chiqmaydi. */
export function StudentInfo({ s }: { s: StudentDetail }) {
  const short = filled([
    { label: h.phone, value: s.phone && formatPhone(s.phone) },
    { label: c.gender, value: s.gender && c.genders[s.gender] },
    { label: c.birthDate, value: s.birthDate && formatYmd(s.birthDate) },
    { label: c.grade, value: s.grade },
  ]);
  const long = filled([
    { label: c.school, value: s.school },
    { label: c.source, value: s.source && t.leads.sources[s.source] },
    { label: c.notes, value: s.notes },
  ]);
  if (short.length + long.length === 0) return null;
  return (
    <Section title={h.info}>
      <li className="p-3.5">
        <dl className="flex flex-col gap-3.5">
          {short.length > 0 && (
            <div className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-3.5 min-[375px]:grid-cols-[1.2fr_1fr]">
              {short.map((i) => (
                <Cell key={i.label} {...i} />
              ))}
            </div>
          )}
          {long.map((i) => (
            <Cell key={i.label} {...i} />
          ))}
        </dl>
      </li>
    </Section>
  );
}
