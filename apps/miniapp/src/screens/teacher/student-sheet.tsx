import { miniappMessages as t } from '@lg/i18n';
import { type AttendanceMark, Avatar, BottomSheet, FIELD_BOX, PrimaryButton } from '@lg/ui-tg';
import type { ReactNode } from 'react';
import { LATE_CHOICES, type RosterStudent } from './attendance-marks.js';
import { hasPhrase, togglePhrase } from './comment-text.js';

const g = t.grades;

const Chip = (p: { on: boolean; tone?: 'late'; onClick: () => void; children: ReactNode }) => (
  <button
    type="button"
    aria-pressed={p.on}
    onClick={p.onClick}
    className={`min-h-11 rounded-full text-[15px] font-medium tabular-nums transition-colors active:opacity-70 ${p.tone ? 'px-0' : 'px-3 min-[360px]:px-3.5'} ${p.on ? (p.tone ? 'bg-warning text-primary-text' : 'bg-primary text-primary-text') : 'bg-surface text-text'}`}
  >
    {p.children}
  </button>
);

/** Ota-onaga izoh: tayyor iboralar va erkin matn. */
function CommentBox(p: { name: string; text: string; onText: (v: string) => void }) {
  return (
    <>
      <div className="flex flex-wrap gap-2">
        {g.phrases.map((x) => (
          <Chip key={x} on={hasPhrase(p.text, x)} onClick={() => p.onText(togglePhrase(p.text, x))}>
            {x}
          </Chip>
        ))}
      </div>
      <textarea
        aria-label={g.commentFor.replace('{name}', p.name)}
        placeholder={g.commentPlaceholder}
        value={p.text}
        rows={2}
        maxLength={1000}
        onChange={(e) => p.onText(e.target.value)}
        className={`min-h-[72px] w-full shrink-0 resize-none px-3.5 py-3 ${FIELD_BOX}`}
      />
    </>
  );
}

/** «Kechikdi»: daqiqasi bosilsa — kechikdi, yana bosilsa — vaqtida keldi (FR-ATT-1). */
function LateBox({ mark, onMark }: { mark: AttendanceMark; onMark: (m: AttendanceMark) => void }) {
  const minutes = mark.kind === 'late' ? mark.minutes : null;
  // Eski yozuvda boshqa daqiqa boʻlishi mumkin (sayt) — u ham koʻrinadi.
  const choices = [...new Set([...LATE_CHOICES, ...(minutes ? [minutes] : [])])];
  return (
    <div role="group" aria-label={t.attendance.lateMinutesPrompt} className="flex flex-col gap-2">
      <p className="text-sm text-text-muted">{t.attendance.lateMinutesPrompt}</p>
      <div className="grid grid-cols-6 gap-1.5">
        {choices
          .sort((a, b) => a - b)
          .map((n) => (
            <Chip
              key={n}
              tone="late"
              on={n === minutes}
              onClick={() =>
                onMark(n === minutes ? { kind: 'present' } : { kind: 'late', minutes: n })
              }
            >
              {n}
            </Chip>
          ))}
      </div>
    </div>
  );
}

export interface StudentSheetProps {
  student: RosterStudent;
  mark: AttendanceMark;
  /** Yozilayotgan izoh; `null` — bu darsga izoh yozib boʻlmaydi. */
  text: string | null;
  onText: (v: string) => void;
  /** `null` — davomat yopilgan: kechikishni oʻzgartirib boʻlmaydi. */
  onMark: ((m: AttendanceMark) => void) | null;
  /** Kechadan oldingi dars: botga xabar ketmaydi (BR-31b). */
  old: boolean;
  onClose: () => void;
}

/** Ism bosilganda (MT-02): ota-onaga izoh va «Kechikdi». «Saqlash» hammasini birga yuboradi. */
export function StudentSheet(p: StudentSheetProps) {
  const { name, parentOnBot } = p.student;
  return (
    <BottomSheet label={name} onClose={p.onClose}>
      <div className="flex items-center gap-3">
        <Avatar name={name} />
        <div className="min-w-0">
          <h2 className="text-lg leading-snug font-semibold break-words text-text">{name}</h2>
          {p.text !== null && <p className="text-sm text-text-muted">{g.sheetTitle}</p>}
        </div>
      </div>
      {p.text !== null && (
        <>
          <CommentBox name={name} text={p.text} onText={p.onText} />
          {parentOnBot === false ? (
            <p className="text-sm text-warning">{g.parentNotOnBot}</p>
          ) : (
            <p className="text-sm text-text-muted">{p.old ? g.sheetHintOld : g.sheetHint}</p>
          )}
        </>
      )}
      {p.onMark && <LateBox mark={p.mark} onMark={p.onMark} />}
      <div className="shrink-0">
        <PrimaryButton onClick={p.onClose}>{g.done}</PrimaryButton>
      </div>
    </BottomSheet>
  );
}
