import type { Meta, StoryObj } from '@storybook/react-vite';
import { errorMessages } from '@lg/i18n';
import { NotSavedView } from './not-saved.js';

const meta: Meta<typeof NotSavedView> = {
  title: 'miniapp/Ustoz/Saqlanmadi',
  component: NotSavedView,
  args: { onOpen: () => undefined, onDismiss: () => undefined },
};
export default meta;
type Story = StoryObj<typeof NotSavedView>;

const label = {
  groupName: '9-A matematika',
  startsAt: '2026-12-20T09:00:00+05:00',
  who: 'Kelmadi: Hamidova Kamola, Nazarov Otabek',
};

export const Davomat: Story = {
  args: {
    items: [
      { lessonId: 'l1', kind: 'attendance', label, reason: errorMessages.LESSON_CANCELLED },
      {
        lessonId: 'l1',
        kind: 'grades',
        label: { ...label, who: 'Aliyev Jasur 90, Berdiyev Islom 85' },
        reason: errorMessages.STUDENT_NOT_ENROLLED,
      },
    ],
  },
};

/** Ilova yangilanishidan oldin navbatga tushgan yozuv: dars nomi yoʻq. */
export const EskiYozuv: Story = {
  args: { items: [{ lessonId: 'l1', kind: 'grades', reason: errorMessages.HTTP_ERROR }] },
};
