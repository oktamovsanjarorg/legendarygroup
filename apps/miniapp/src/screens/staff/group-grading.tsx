import { GRADED_KINDS, type GradedKind, type GradingConfig } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { Section, Segmented, useClosingConfirmation, useMainButton } from '@lg/ui-tg';
import { Check } from 'lucide-react';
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

/** Baholanadigan turlar: belgilash ro'yxati (tartib — `GRADED_KINDS`). */
function KindsSection(p: { kinds: readonly GradedKind[]; onToggle: (k: GradedKind) => void }) {
  return (
    <Section title={c.gradingKinds} footer={p.kinds.length === 0 ? c.gradingOffHint : undefined}>
      {GRADED_KINDS.map((k) => {
        const on = p.kinds.includes(k);
        return (
          <li key={k} className="border-b border-border last:border-0">
            <button
              type="button"
              role="checkbox"
              aria-checked={on}
              onClick={() => p.onToggle(k)}
              className="flex min-h-12 w-full items-center justify-between gap-3 px-4 py-2 text-left text-base text-text hover:bg-surface"
            >
              {s.gradeKinds[k]}
              {on && <Check className="size-5 text-primary" aria-hidden />}
            </button>
          </li>
        );
      })}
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
    visible: changed,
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
    <Screen title={c.grading} subtitle={p.groupName}>
      <div className="px-2">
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
