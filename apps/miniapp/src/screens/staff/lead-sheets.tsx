import type { GroupListItem, LessonDto } from '@lg/contracts';
import { formatYmd, miniappMessages as t } from '@lg/i18n';
import { Avatar, BottomSheet, PillChoice, PrimaryButton, TextArea } from '@lg/ui-tg';
import { type ReactNode, useState } from 'react';
import { scheduleText } from '../../data/staff-groups.js';
import { useSheetBack } from '../../sheet-back.js';
import { RadioRows } from './pick-kit.js';

const c = t.leads;

interface SheetProps {
  name: string;
  saving: boolean;
  notice?: ReactNode;
  onClose: () => void;
}

function LeadSheet(p: SheetProps & { title: string; children: ReactNode }) {
  useSheetBack(p.onClose);
  return (
    <BottomSheet cards label={p.title} onClose={p.onClose}>
      <header className="flex items-center gap-3 px-1">
        <Avatar name={p.name} />
        <span className="flex min-w-0 flex-col">
          <h2 className="text-lg font-bold break-words text-text">{p.name}</h2>
          <span className="text-sm text-text-muted">{p.title}</span>
        </span>
      </header>
      {p.notice}
      {p.children}
    </BottomSheet>
  );
}

export interface TrialSheetProps extends SheetProps {
  groups: readonly GroupListItem[];
  groupId: string | null;
  /** Tanlangan guruhning yaqin 14 kundagi darslari. */
  lessons: readonly LessonDto[];
  onGroup: (id: string) => void;
  onSave: (lessonId: string) => void;
}

/** Sinov darsi: guruh → dars (eng yaqini tayyor turadi). */
export function TrialSheet(p: TrialSheetProps) {
  const [picked, setPicked] = useState<string | null>(null);
  const group = p.groups.find((g) => g.id === p.groupId);
  const lesson = p.lessons.find((l) => l.id === picked) ?? p.lessons[0];
  return (
    <LeadSheet {...p} title={c.trial}>
      <div className="shrink-0">
        <RadioRows
          label={c.trialGroup}
          value={p.groupId}
          options={p.groups.map((g) => ({
            value: g.id,
            title: g.name,
            hint: scheduleText(g.slots) || undefined,
            before: <Avatar name={g.name} />,
          }))}
          onChange={(id) => {
            setPicked(null);
            p.onGroup(id);
          }}
        />
      </div>
      {group && (
        <div className="shrink-0">
          {p.lessons.length === 0 ? (
            <p className="px-1 text-sm text-text-muted">{c.noLessons}</p>
          ) : (
            <PillChoice
              label={c.trialLesson}
              value={lesson?.id ?? null}
              options={p.lessons.map((l) => ({
                value: l.id,
                label: `${formatYmd(l.date)} · ${l.startTime}`,
              }))}
              onChange={(id) => id !== null && setPicked(id)}
            />
          )}
        </div>
      )}
      {/* Roʻyxat uzun boʻlsa ham tugma koʻrinib turadi. */}
      <div className="sticky bottom-0 shrink-0 bg-surface pt-1">
        <PrimaryButton
          disabled={!lesson || !group || p.saving}
          onClick={() => lesson && p.onSave(lesson.id)}
        >
          {group ? c.trialTo.replace('{group}', group.name) : c.trialSave}
        </PrimaryButton>
      </div>
    </LeadSheet>
  );
}

/** «Rad etdi»: sabab majburiy. */
export function LostSheet(p: SheetProps & { onSave: (reason: string) => void }) {
  const [text, setText] = useState('');
  const reason = text.trim();
  return (
    <LeadSheet {...p} title={c.to.lost}>
      <TextArea
        label={c.lostReason}
        rows={3}
        maxLength={300}
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <p className="px-1 text-sm text-text-muted">{c.lostHint}</p>
      <button
        type="button"
        disabled={reason.length < 3 || p.saving}
        onClick={() => p.onSave(reason)}
        className="min-h-13 w-full shrink-0 rounded-2xl bg-danger text-base font-bold text-white disabled:opacity-40"
      >
        {c.lostSave}
      </button>
    </LeadSheet>
  );
}
