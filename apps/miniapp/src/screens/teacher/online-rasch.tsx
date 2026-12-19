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

/** T-281 (F-08): Rasch standart ball va daraja; < 15 topshiruvchida — nima kerakligi aytiladi. */
export function OnlineRasch({ rasch }: { rasch: TestRaschView }) {
  return (
    <Section title={m.raschTitle}>
      {!rasch.ready ? (
        <p className="px-4 py-3 text-sm text-text-muted">
          {m.raschNotReady
            .replace('{need}', String(rasch.needed))
            .replace('{n}', String(rasch.attempts))}
        </p>
      ) : (
        <>
          <p className="px-4 py-2 text-sm text-text-muted">{m.raschHint}</p>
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
        </>
      )}
    </Section>
  );
}
