import { describe, expect, it } from 'vitest';
import { editNote, lockedText } from './attendance-window.js';

const w = (date: string, editUntil: string | null, canEdit = true) => ({
  date,
  editUntil,
  canEdit,
});

describe('BR-30: davomat muddati matnlari', () => {
  it('ustoz: kecha, oldinroq, oxirgi kun; bugun — matn yoʻq', () => {
    expect(editNote(w('2026-12-25', '2026-12-28'), '2026-12-26')).toBe(
      'Kechagi dars. Davomatni 28-dekabrgacha tuzatsa boʻladi.',
    );
    expect(editNote(w('2026-12-25', '2026-12-28'), '2026-12-27')).toBe(
      '25-dekabr darsi. Davomatni 28-dekabrgacha tuzatsa boʻladi.',
    );
    expect(editNote(w('2026-12-25', '2026-12-28'), '2026-12-28')).toBe(
      '25-dekabr darsi. Davomatni bugun kechgacha tuzatsa boʻladi.',
    );
    expect(editNote(w('2026-12-26', '2026-12-29'), '2026-12-26')).toBeUndefined();
  });

  it('xodimda muddat yoʻq; yopiq va hali boʻlmagan dars — bitta qator', () => {
    expect(editNote(w('2026-12-20', null), '2026-12-26')).toBeUndefined();
    expect(lockedText(w('2026-12-20', '2026-12-23', false), '2026-12-26')).toBe(
      '20-dekabr darsi · davomat yopilgan',
    );
    expect(lockedText(w('2026-12-28', null, false), '2026-12-26')).toBe(
      '28-dekabr darsi · hali boʻlmagan',
    );
    expect(lockedText(w('2026-12-26', '2026-12-29'), '2026-12-26')).toBeUndefined();
  });
});
