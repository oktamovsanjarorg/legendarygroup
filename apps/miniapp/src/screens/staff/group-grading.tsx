import { GRADED_KINDS, type GradedKind, type GradingConfig } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import {
  type IconTone,
  Section,
  Segmented,
  Switch,
  ToneIcon,
  useClosingConfirmation,
  useMainButton,
} from '@lg/ui-tg';
import { ClipboardCheck, type LucideIcon, Star } from 'lucide-react';
import { useState } from 'react';
import { Screen } from './form-kit.js';

const c = t.staffGroups;
const s = t.student;

export interface GroupGradingViewProps {
  groupName: string;
  initial: GradingConfig;
  saving: boolean;
  onSave: (config: GradingConfig) => void;
}

const same = (a: GradingConfig, b: GradingConfig) =>
  a.scale === b.scale &&
  a.kinds.length === b.kinds.length &&
  a.kinds.every((k) => b.kinds.includes(k));

/** Guruh qatoridagi qisqa matn: «100 balli · Uy vazifasi, Faollik». */
export const gradingText = (g: GradingConfig) =>
  g.kinds.length === 0
    ? c.gradingOff
    : `${t.staffCourses.scales[g.scale]} · ${g.kinds.map((k) => s.gradeKinds[k]).join(', ')}`;

const LOOK: Record<GradedKind, { icon: LucideIcon; tone: IconTone }> = {
  homework: { icon: ClipboardCheck, tone: 'violet' },
  activity: { icon: Star, tone: 'amber' },
};

/** Baholanadigan turlar: yoqish-oʻchirish (tartib — `GRADED_KINDS`). */
function KindsSection(p: { kinds: readonly GradedKind[]; onToggle: (k: GradedKind) => void }) {
  return (
    <Section title={c.whatGraded} footer={p.kinds.length === 0 ? c.gradingOffHint : undefined}>
      {GRADED_KINDS.map((k) => (
        <li key={k} className="flex min-h-14 items-center gap-3 px-3.5 py-1">
          <ToneIcon {...LOOK[k]} />
          <span className="min-w-0 flex-1 text-base font-semibold text-text">
            {s.gradeKinds[k]}
          </span>
          <Switch label={s.gradeKinds[k]} on={p.kinds.includes(k)} onChange={() => p.onToggle(k)} />
        </li>
      ))}
    </Section>
  );
}

/** MS-12a Baholash sozlamasi (BR-33, BR-33a; `group.manage`). */
export function GroupGradingView(p: GroupGradingViewProps) {
  const [form, setForm] = useState<GradingConfig>(p.initial);
  const changed = !same(form, p.initial);
  const rescale = form.scale !== p.initial.scale;
  useClosingConfirmation(changed);
  useMainButton({
    text: c.save,
    disabled: !changed,
    loading: p.saving,
    onClick: () => p.onSave(form),
  });
  const toggle = (k: GradedKind) =>
    setForm((f) => ({
      ...f,
      kinds: f.kinds.includes(k)
        ? f.kinds.filter((x) => x !== k)
        : GRADED_KINDS.filter((x) => x === k || f.kinds.includes(x)),
    }));
  return (
    <Screen title={c.grading} subtitle={p.groupName} narrow>
      <div className="px-1">
        <Segmented
          label={c.gradingScale}
          value={form.scale}
          options={(['0_5', '0_100'] as const).map((value) => ({
            value,
            label: t.staffCourses.scales[value],
          }))}
          onChange={(scale) => setForm((f) => ({ ...f, scale }))}
        />
      </div>
      {rescale && (
        <p role="status" className="mx-2 rounded-xl bg-warning-bg p-3 text-sm text-warning">
          {form.scale === '0_100' ? c.rescaleUp : c.rescaleDown}
        </p>
      )}
      <KindsSection kinds={form.kinds} onToggle={toggle} />
    </Screen>
  );
}
