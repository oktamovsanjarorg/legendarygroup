import { miniappMessages as t } from '@lg/i18n';
import { TextArea } from '@lg/ui-tg';

export interface ReasonInput {
  value: string;
  onChange: (v: string) => void;
}

/** O'tgan kun (BR-30): xodim davomatni o'zgartirsa, sabab ixtiyoriy. */
export function ReasonBlock(p: { reason?: ReasonInput }) {
  if (!p.reason) return null;
  const { value, onChange } = p.reason;
  return (
    <div className="px-2">
      <TextArea
        label={t.staffAttendance.reason}
        rows={1}
        maxLength={500}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      <p className="px-4 pt-1 text-sm text-text-muted">{t.staffAttendance.reasonHint}</p>
    </div>
  );
}
