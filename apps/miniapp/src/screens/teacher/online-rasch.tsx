import type { RaschLevel, TestRaschView } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { type ChipTone, ListItem, Section, StatusChip } from '@lg/ui-tg';

const m = t.onlineTeacher;

const TONE: Record<RaschLevel, ChipTone> = {
  'A+': 'success',
  A: 'success',
  'B+': 'info',
  B: 'info',
  'C+': 'warning',
  C: 'warning',
};

/** Ball ustidagi izoh: shkala, «dastlabki», yozma qism; ball chiqmasa — sababi. */
function hints(r: TestRaschView): string[] {
  if (r.state === 'no_subject') return [m.raschNoSubject];
  if (!r.ready)
    return [m.raschNotReady.replace('{need}', String(r.needed)).replace('{n}', String(r.attempts))];
  if (r.legacy) return [m.raschHintOld];
  return [
    ...(r.preliminary
      ? [
          m.raschPreliminary
            .replace('{n}', String(r.attempts))
            .replace('{need}', String(r.calibrateAt)),
        ]
      : []),
    r.testPartOnly ? `${m.raschHint} ${m.raschTestPart}` : m.raschHint,
  ];
}

/**
 * T-281, T-541 (BR-53): Rasch bali va daraja — birinchi topshiruvchidan. Fan mos kelmasa (chet tili, DTM) yoki hali
 * hech kim topshirmagan boʻlsa boʻlim koʻrinmaydi: natijalar (foiz) yuqorida bor.
 */
export function OnlineRasch({ rasch }: { rasch: TestRaschView }) {
  if (rasch.state === 'not_applicable' || rasch.attempts === 0) return null;
  return (
    <Section title={m.raschTitle}>
      {hints(rasch).map((text) => (
        <p key={text} className="px-4 py-2 text-sm text-text-muted">
          {text}
        </p>
      ))}
      {rasch.students.map((s) => (
        <ListItem
          key={s.studentId}
          title={s.studentName ?? '—'}
          after={
            <span className="flex items-center gap-2">
              <span className="font-semibold text-text tabular-nums">{s.standardScore}</span>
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
