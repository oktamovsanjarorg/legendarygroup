import type { RaschLevel, TestRaschView } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { Avatar, type ChipTone, ListItem, Section, StatusChip, ToneIcon } from '@lg/ui-tg';
import { Star } from 'lucide-react';
import { decimalText } from '../../data/results-format.js';

const m = t.onlineTeacher;

const TONE: Record<RaschLevel, ChipTone> = {
  'A+': 'success',
  A: 'success',
  'B+': 'info',
  B: 'info',
  'C+': 'warning',
  C: 'warning',
};

/** Roʻyxat ostidagi izoh: shkala va yozma qism. */
function scaleHint(r: TestRaschView): string | undefined {
  if (!r.ready) return undefined;
  if (r.legacy) return m.raschHintOld;
  return r.testPartOnly ? `${m.raschHint} ${m.raschTestPart}` : m.raschHint;
}

/** Ball hali chiqmagan yoki dastlabki: nechta topshirgan va nechta kerak (son serverdan, BR-53). */
function Waiting({ r }: { r: TestRaschView }) {
  if (r.state === 'no_subject')
    return <li className="px-3.5 py-3 text-[15px] text-text-muted">{m.raschNoSubject}</li>;
  if (r.ready && !r.preliminary) return null;
  const need = r.ready ? r.calibrateAt : r.needed;
  return (
    <ListItem
      before={<ToneIcon icon={Star} tone="indigo" />}
      title={r.ready ? m.raschPreliminary : m.raschNotReady.replace('{need}', String(need))}
      subtitle={
        r.ready
          ? m.raschFinal.replace('{need}', String(need))
          : m.raschNow.replace('{n}', String(r.attempts))
      }
      after={
        <b className="text-[17px] text-text tabular-nums">
          {r.attempts}/{need}
        </b>
      }
    />
  );
}

/**
 * T-281, T-541 (BR-53): Rasch bali va daraja — birinchi topshiruvchidan. Fan mos kelmasa (chet tili, DTM) yoki hali
 * hech kim topshirmagan boʻlsa boʻlim koʻrinmaydi: natijalar (foiz) yuqorida bor.
 */
export function OnlineRasch({ rasch }: { rasch: TestRaschView }) {
  if (rasch.state === 'not_applicable' || rasch.attempts === 0) return null;
  return (
    <Section title={m.raschTitle} footer={scaleHint(rasch)}>
      <Waiting r={rasch} />
      {rasch.students.map((s) => (
        <ListItem
          key={s.studentId}
          before={<Avatar name={s.studentName ?? '—'} size="sm" />}
          title={s.studentName ?? '—'}
          after={
            <span className="flex items-center gap-2">
              <b className="text-[17px] text-text tabular-nums">{decimalText(s.standardScore)}</b>
              {s.level ? (
                <StatusChip tone={TONE[s.level]}>{s.level}</StatusChip>
              ) : (
                <StatusChip tone="muted">{m.raschNoLevel}</StatusChip>
              )}
            </span>
          }
        />
      ))}
    </Section>
  );
}
