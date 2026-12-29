import { describe, expect, it } from 'vitest';
import { editNote, lockedText } from './attendance-window.js';

const w = (date: string, editUntil: string | null, canEdit = true) => ({
  date,
  editUntil,
  canEdit,
});

describe('BR-30: davomat muddati matnlari', () => {
  it('ustoz: qachongacha, oxirgi kun; bugun — matn yoʻq', () => {
    expect(editNote(w('2026-12-25', '2026-12-28'), '2026-12-27')).toBe(
      'Davomatni 28-dekabrgacha tuzatsa boʻladi.',
    );
    expect(editNote(w('2026-12-25', '2026-12-28'), '2026-12-28')).toBe(
      'Davomatni bugun kechgacha tuzatsa boʻladi.',
    );
    expect(editNote(w('2026-12-26', '2026-12-29'), '2026-12-26')).toBeUndefined();
  });

  it('xodimda muddat yoʻq; yopiq va hali boʻlmagan dars — bitta qator', () => {
    expect(editNote(w('2026-12-20', null), '2026-12-26')).toBeUndefined();
    expect(lockedText(w('2026-12-20', '2026-12-23', false), '2026-12-26')).toBe('Davomat yopilgan');
    expect(lockedText(w('2026-12-28', null, false), '2026-12-26')).toBe('Dars hali boʻlmagan');
    expect(lockedText(w('2026-12-26', '2026-12-29'), '2026-12-26')).toBeUndefined();
  });
});
