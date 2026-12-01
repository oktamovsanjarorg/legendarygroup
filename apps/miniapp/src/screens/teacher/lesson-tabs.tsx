import { miniappMessages as t } from '@lg/i18n';
import { Segmented } from '@lg/ui-tg';

export type LessonTab = 'attendance' | 'grades';

/** Dars ekrani tepasida: «Davomat | Baholar» — baho qo'yish yo'li doim ko'rinadi (T-185). */
export function LessonTabs(p: { active: LessonTab; onChange: (tab: LessonTab) => void }) {
  return (
    <div className="px-4 pt-3">
      <Segmented
        label={t.lessonTabs.label}
        value={p.active}
        onChange={p.onChange}
        options={[
          { value: 'attendance', label: t.lessonTabs.attendance },
          { value: 'grades', label: t.lessonTabs.grades },
        ]}
      />
    </div>
  );
}
