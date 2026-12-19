import { miniappMessages as t } from '@lg/i18n';
import { TextField } from '@lg/ui-tg';
import type { GroupForm } from '../../data/staff-groups.js';
import { Fields } from './form-kit.js';

const c = t.staffGroups;

export interface GroupLabels {
  place: readonly string[];
  subject: readonly string[];
}

interface LabelFieldsProps {
  form: GroupForm;
  /** Avval kiritilgan joy va fanlar. */
  labels?: GroupLabels;
  onForm: (f: GroupForm) => void;
}

/** Joy va fan (ADR 0015): yozish yoki avvalgi guruhlardagidan bir bosishda tanlash. */
export function LabelFields({ form, labels, onForm }: LabelFieldsProps) {
  const fields = [
    { key: 'place', label: c.place, hint: c.placeHint },
    { key: 'subject', label: c.subject, hint: c.subjectHint },
  ] as const;
  return (
    <Fields footer={c.labelsHint}>
      {fields.map(({ key, label, hint }) => (
        <div key={key} className="flex flex-col gap-2">
          <TextField
            label={label}
            placeholder={hint}
            autoComplete="off"
            maxLength={60}
            value={form[key]}
            onChange={(e) => onForm({ ...form, [key]: e.target.value })}
          />
          <div className="flex flex-wrap gap-2">
            {(labels?.[key] ?? [])
              .filter((x) => x !== form[key])
              .map((x) => (
                <button
                  key={x}
                  type="button"
                  onClick={() => onForm({ ...form, [key]: x })}
                  className="min-h-11 rounded-xl bg-surface-alt px-4 text-sm font-medium text-text"
                >
                  {x}
                </button>
              ))}
          </div>
        </div>
      ))}
    </Fields>
  );
}
