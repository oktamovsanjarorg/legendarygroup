import { miniappMessages as t } from '@lg/i18n';
import { TelegramProvider } from '@lg/ui-tg';
import { createFakeWebApp, type FakeWebApp } from '@lg/ui-tg/testing';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { changedGrades, draftComments, lessonGrades } from '../../data/grades-map.js';
import { AttendanceView } from './attendance.js';
import { GradesView, type GradesViewProps } from './grades.js';
import { LessonTabs } from './lesson-tabs.js';
import { LESSON, ROSTER } from './mock.js';

afterEach(cleanup);
const wrap = (wa: FakeWebApp, ui: ReactNode) =>
  render(<TelegramProvider webApp={wa}>{ui}</TelegramProvider>);
const S1 = ROSTER[0]!;
const S2 = ROSTER[1]!;
const g = t.grades;

const view = (over: Partial<GradesViewProps> = {}) => {
  const wa = createFakeWebApp();
  const onSave = vi.fn();
  wrap(
    wa,
    <GradesView
      lesson={LESSON}
      students={ROSTER.slice(0, 3)}
      absent={new Set([S2.id])}
      grades={{ scale: '0_5', kinds: ['homework', 'activity'], saved: {}, date: '2026-11-26' }}
      locked={false}
      onSave={onSave}
      {...over}
    />,
  );
  return { wa, onSave };
};

describe('MT-02b Baholar (FR-GRD-1, BR-33, BR-37)', () => {
  it('0–5: baho tanlash → MainButton «Saqlash (2)»; tur almashtirilsa alohida', async () => {
    const { wa, onSave } = view();
    expect(wa.MainButton.params.is_visible).toBeFalsy();
    fireEvent.click(
      screen
        .getByRole('radiogroup', { name: g.pick.replace('{name}', S1.name) })
        .querySelectorAll('button')[5]!,
    );
    fireEvent.click(screen.getByRole('radio', { name: t.student.gradeKinds.activity }));
    fireEvent.click(
      screen
        .getByRole('radiogroup', { name: g.pick.replace('{name}', S1.name) })
        .querySelectorAll('button')[4]!,
    );
    await waitFor(() => expect(wa.MainButton.params.text).toBe('Saqlash (2)'));
    expect(wa.closingConfirmation).toBe(true);
    act(() => wa.MainButton.click());
    expect(onSave.mock.calls[0]?.[0]).toEqual(
      expect.arrayContaining([
        { studentId: S1.id, kind: 'homework', value: 5 },
        { studentId: S1.id, kind: 'activity', value: 4 },
      ]),
    );
  });

  it('kelmagan oʻquvchi belgilanadi; muddat tugagan — tahrirlab boʻlmaydi', () => {
    view({ locked: true });
    expect(screen.getByText(g.absent)).toBeTruthy();
    expect(screen.getByText(g.locked)).toBeTruthy();
    const first = screen.getByRole('radiogroup', { name: g.pick.replace('{name}', S1.name) });
    expect(first.querySelector('button')?.hasAttribute('disabled')).toBe(true);
  });

  it('0–100: raqam maydoni; guruhda baholash yoʻq — izoh', () => {
    view({ grades: { scale: '0_100', kinds: ['homework'], saved: {}, date: '2026-11-26' } });
    expect(screen.getByLabelText(g.pick.replace('{name}', S1.name))).toHaveProperty(
      'type',
      'number',
    );
    expect(screen.queryByRole('radio', { name: t.student.gradeKinds.activity })).toBeNull();
    cleanup();
    view({ grades: { scale: '0_5', kinds: [], saved: {}, date: '2026-11-26' } });
    expect(screen.getByText(g.off)).toBeTruthy();
  });

  it('faqat oʻzgargan baholar yuboriladi; nomaʼlum tur tashlanadi', () => {
    const saved = { [`${S1.id}:homework`]: 4 };
    expect(changedGrades(saved, { ...saved, [`${S2.id}:homework`]: 3 })).toEqual([
      { studentId: S2.id, kind: 'homework', value: 3 },
    ]);
    const r = lessonGrades({
      lessonId: 'l',
      groupId: 'g',
      groupName: 'G',
      date: '2026-11-26',
      scale: '0_5',
      allowedKinds: ['homework', 'other'],
      grades: [],
      comments: [],
    });
    expect(r.kinds).toEqual(['homework']);
  });

  it('FR-GRD-2: izoh — 0–100 shkalada ham; kim koʻrishi tanlanadi; saqlangach tozalanadi', async () => {
    const { wa, onSave } = view({
      grades: {
        scale: '0_100',
        kinds: ['homework'],
        saved: {},
        comments: { [S1.id]: [{ id: 'c1', text: 'Oldingi izoh', visibility: 'guardian' }] },
        date: '2026-11-26',
      },
    });
    expect(screen.getByText('Oldingi izoh')).toBeTruthy();
    fireEvent.change(screen.getByLabelText(g.pick.replace('{name}', S1.name)), {
      target: { value: '87' },
    });
    fireEvent.click(
      screen.getByRole('button', { name: g.addCommentFor.replace('{name}', S1.name) }),
    );
    fireEvent.change(screen.getByLabelText(g.commentFor.replace('{name}', S1.name)), {
      target: { value: '  Uy vazifasi yaxshi, talaffuz ustida ishlasin.  ' },
    });
    fireEvent.click(
      screen.getByRole('button', { name: g.addCommentFor.replace('{name}', S2.name) }),
    );
    fireEvent.click(screen.getAllByRole('radio', { name: t.student.internal })[1]!);
    await waitFor(() => expect(wa.MainButton.params.text).toBe('Saqlash (2)'));
    act(() => wa.MainButton.click());
    expect(onSave).toHaveBeenCalledWith(
      [{ studentId: S1.id, kind: 'homework', value: 87 }],
      [
        {
          studentId: S1.id,
          text: 'Uy vazifasi yaxshi, talaffuz ustida ishlasin.',
          visibility: 'guardian',
        },
      ],
    );
    await waitFor(() =>
      expect(screen.queryByLabelText(g.commentFor.replace('{name}', S1.name))).toBeNull(),
    );
  });

  it('muddat tugagan — izoh yozish tugmasi yoʻq; boʻsh izoh yuborilmaydi', () => {
    view({ locked: true });
    expect(
      screen.queryByRole('button', { name: g.addCommentFor.replace('{name}', S1.name) }),
    ).toBeNull();
    expect(
      draftComments({
        a: { text: '  ', visibility: 'guardian' },
        b: { text: 'x', visibility: 'internal' },
      }),
    ).toEqual([{ studentId: 'b', text: 'x', visibility: 'internal' }]);
  });

  it('lessonGrades: izohlar oʻquvchi boʻyicha, eskisi avval', () => {
    const c = (id: string, text: string) => ({
      id,
      studentId: 's1',
      groupId: 'g',
      lessonId: 'l',
      text,
      visibility: 'guardian' as const,
      createdBy: 'u',
      createdAt: '',
      updatedAt: '',
    });
    const r = lessonGrades({
      lessonId: 'l',
      groupId: 'g',
      groupName: 'G',
      date: '2026-11-26',
      scale: '0_100',
      allowedKinds: ['homework'],
      grades: [],
      comments: [c('c2', 'yangi'), c('c1', 'eski')],
    });
    expect(r.comments?.s1?.map((x) => x.text)).toEqual(['eski', 'yangi']);
  });

  it('T-185: davomat saqlangan — katta tugma «Baho qoʻyish»; oʻzgartirilsa yana «Saqlash»', () => {
    const onGrades = vi.fn();
    const wa = createFakeWebApp();
    wrap(
      wa,
      <AttendanceView
        lesson={LESSON}
        students={ROSTER}
        saved={{}}
        onSave={vi.fn()}
        onGrades={onGrades}
      />,
    );
    expect(wa.MainButton.params.text).toBe(g.open);
    expect(wa.MainButton.params.is_visible).toBe(true);
    act(() => wa.MainButton.click());
    expect(onGrades).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByText(ROSTER[0]!.name));
    expect(wa.MainButton.params.text).toMatch(/^Saqlash/);
  });

  it('T-185: «Davomat | Baho va izoh» almashtirgichi', () => {
    const onChange = vi.fn();
    wrap(createFakeWebApp(), <LessonTabs active="attendance" onChange={onChange} />);
    fireEvent.click(screen.getByRole('radio', { name: t.lessonTabs.grades }));
    expect(onChange).toHaveBeenCalledWith('grades');
  });
});
