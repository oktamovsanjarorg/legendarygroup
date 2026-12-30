import type { LessonDto } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { Section, TextArea, useMainButton } from '@lg/ui-tg';
import { useState } from 'react';
import { dayLabel, dayName } from './calendar-week.js';
import { EmptyRow, Fields, Screen } from './form-kit.js';
import { ChoiceSection } from './kit.js';

const c = t.staffCalendar;
const n = c.notify;

type Comp = 'none' | 'credit';
type Who = 'everyone' | 'none';

/** Bekor qilingani haqidagi xabar matni (sababi yozilmaydi — u markaz ichida qoladi). */
export const cancelText = (l: LessonDto): string =>
  n.text
    .replace('{group}', l.group.name)
    .replace('{day}', `${dayName(l.date)?.toLowerCase()}, ${dayLabel(l.date)}`)
    .replace('{start}', l.startTime)
    .replace('{end}', l.endTime);

/** `off` — xabar yuborib boʻlmaydi (`why` — nega); `count: null` — hali maʼlum emas. */
export type CancelAudience =
  { off: string } | { off?: undefined; count: number | null; failed: boolean };

const countText = (a: { count: number | null; failed: boolean }) => {
  if (a.failed) return n.failed;
  return a.count === null ? n.counting : n.count.replace('{n}', String(a.count));
};

/** Kimga xabar borishi — bekor qilishdan oldin koʻrinadi va tanlanadi (Q-151). */
function Notify(p: {
  lesson: LessonDto;
  audience: CancelAudience;
  who: Who;
  onWho: (w: Who) => void;
}) {
  const a = p.audience;
  if (a.off !== undefined)
    return (
      <Section title={n.title}>
        <EmptyRow text={a.off} />
      </Section>
    );
  return (
    <ChoiceSection<Who>
      title={n.title}
      value={p.who}
      options={[
        { value: 'everyone', label: n.everyone, hint: countText(a) },
        { value: 'none', label: n.none },
      ]}
      footer={p.who === 'everyone' && n.preview.replace('{text}', cancelText(p.lesson))}
      onChange={p.onWho}
    />
  );
}

export interface LessonCancelProps {
  lesson: LessonDto;
  audience: CancelAudience;
  saving: boolean;
  /** Dars bekor qilindi, lekin xabar ketmadi: faqat xabar qayta yuboriladi. */
  unsent: boolean;
  onSave: (v: { reason: string; compensation: 'credit' | null; notify: boolean }) => void;
  onResend: () => void;
}

/** Bekor qilish (BR-5): sabab majburiy; kredit hozir yoki keyin; xabar kimga borishi koʻrinadi. */
export function LessonCancelView(p: LessonCancelProps) {
  const [reason, setReason] = useState('');
  const [comp, setComp] = useState<Comp>('none');
  const [who, setWho] = useState<Who>('everyone');
  useMainButton({
    text: p.unsent ? n.resend : c.cancel,
    disabled: !p.unsent && reason.trim().length < 3,
    loading: p.saving,
    onClick: () =>
      p.unsent
        ? p.onResend()
        : p.onSave({
            reason: reason.trim(),
            compensation: comp === 'credit' ? 'credit' : null,
            notify: p.audience.off === undefined && who === 'everyone',
          }),
  });
  if (p.unsent)
    return (
      <Screen title={c.cancel} subtitle={p.lesson.group.name}>
        <Section>
          <EmptyRow text={n.unsent} />
        </Section>
      </Screen>
    );
  return (
    <Screen title={c.cancel} subtitle={p.lesson.group.name}>
      <Fields footer={c.cancelHint}>
        <TextArea
          label={c.reason}
          rows={3}
          maxLength={300}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
      </Fields>
      <Notify lesson={p.lesson} audience={p.audience} who={who} onWho={setWho} />
      <ChoiceSection<Comp>
        title={c.compensation}
        value={comp}
        options={(['none', 'credit'] as const).map((value) => ({
          value,
          label: c.compensations[value],
          hint: value === 'none' ? c.compensationLater : undefined,
        }))}
        onChange={setComp}
      />
    </Screen>
  );
}
