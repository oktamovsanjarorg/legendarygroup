import { miniappMessages as t } from '@lg/i18n';
import { TelegramProvider } from '@lg/ui-tg';
import { createFakeWebApp } from '@lg/ui-tg/testing';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi, beforeEach } from 'vitest';
import { studentListUrl } from '../../data/staff-students.js';
import { ROSTER_START, type RosterFilters, rosterView } from '../../data/student-roster.js';
import { ROSTER, ROSTER_ABSENT, ROSTER_DEBTS, ROSTER_FANS } from './roster-mock.js';
import { type StudentListViewProps, StudentListView } from './student-list.js';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
/** Telefon koʻrinishi; jadval — `students-table.test.tsx`. */
beforeEach(() => {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
});

const c = t.students;

/** Tanlov haqiqiy sahifadagidek: bosilsa roʻyxat shu zahoti oʻzgaradi. */
function Page(p: Partial<StudentListViewProps> & { start: RosterFilters }) {
  const [filters, setFilters] = useState(p.start);
  const debts = p.debts ?? ROSTER_DEBTS;
  return (
    <StudentListView
      filters={filters}
      view={rosterView(
        {
          students: ROSTER,
          debts: typeof debts === 'string' ? undefined : debts,
          byPhone: new Set(),
          fans: ROSTER_FANS,
        },
        filters,
      )}
      fans={ROSTER_FANS}
      debts={debts}
      onDebts={vi.fn()}
      absent={ROSTER_ABSENT}
      counts={{ active: 8, archived: 36 }}
      elsewhere={0}
      refreshing={false}
      onOpen={vi.fn()}
      onNew={vi.fn()}
      onInvite={vi.fn()}
      {...p}
      onFilters={setFilters}
    />
  );
}
const open = (over: Partial<StudentListViewProps> = {}, start: Partial<RosterFilters> = {}) => {
  const wa = createFakeWebApp();
  render(
    <TelegramProvider webApp={wa}>
      <Page start={{ ...ROSTER_START, ...start }} {...over} />
    </TelegramProvider>,
  );
  return wa;
};
const row = (name: string) => {
  const li = screen.getByText(name).closest('li');
  if (!li) throw new Error(name);
  return li;
};
const names = () =>
  ROSTER.filter((s) => screen.queryByText(s.name))
    .map((s) => s.id)
    .join('');
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const sheet = () => within(screen.getByRole('dialog'));

describe('MS-04 qatori (T-566)', () => {
  it('guruh va eng muhim gap; qarz oʻngda; rangli yorliqlar yoʻq', () => {
    open();
    expect(row('Abdurahmonov Muhammadamin').textContent).toBe(
      'AMAbdurahmonov Muhammadamin·1-guruh·2 ta kelmadi',
    );
    expect(row('Berdiyev Islom').textContent).toContain('Kimyo (2-guruh)');
    expect(row('Eshonqulov Temur').textContent).toMatch(/B1·46 kun oʻtdi.*1\s300\s000$/);
    expect(row('Karimov Bobur').textContent).toContain(c.frozen);
    expect(row('Oʻrinboyeva Malika').textContent).toContain(c.noGroup);
    expect(screen.queryByText(t.studentTags.paid)).toBeNull();
  });

  it('koʻp guruhli: birinchisi va qolgani soni bilan; qarzdorda bitta gap', () => {
    open();
    expect(row('Gʻaniyeva Shahzoda').textContent).toMatch(/1-guruh \+2·4 ta kelmadi.*1\s600\s000$/);
  });

  it('«Ulash»: botda hech kimi yoʻqda; qarzdorda oʻrnida qarz; «Ota-onasiz»da hammada', () => {
    const onInvite = vi.fn();
    open({ onInvite });
    const label = (name: string) => c.inviteLabel.replace('{name}', name);
    click(label('Boboyeva Rayhona'));
    expect(onInvite).toHaveBeenCalledWith(expect.objectContaining({ id: 'c' }));
    expect(screen.getAllByText(c.invite)).toHaveLength(1);
    click(`${c.marks.noParent} 3`);
    expect(screen.getAllByText(c.invite)).toHaveLength(3);
    expect(row('Gʻaniyeva Shahzoda').textContent).toMatch(/qarz 1\s600\s000/);
  });

  it('qarzlar kelguncha «Ulash» chiqmaydi; kelmasa — qayta urinish', () => {
    open({ debts: 'loading' });
    expect(screen.queryByText(c.invite)).toBeNull();
    expect(screen.getByRole('button', { name: c.marks.debt })).toBeTruthy();
    cleanup();
    const onDebts = vi.fn();
    open({ debts: 'failed', onDebts });
    click(t.states.retry);
    expect(onDebts).toHaveBeenCalledOnce();
  });

  it('raqam qidirilganda kod va topilgan telefon koʻrinadi', () => {
    open({}, { q: '93 555' });
    expect(names()).toBe('d');
    expect(row('Eshonqulov Temur').textContent).toMatch(/LG-10001·\+998.93.555.00.11/);
  });
});

describe('MS-04 filtrlar (T-566)', () => {
  it('guruh va belgilar bir bosishda, yana bosilsa — hammasi', () => {
    open();
    fireEvent.click(screen.getByRole('radio', { name: '1-guruh 3' }));
    expect(names()).toBe('ace');
    click(`${c.marks.debt} 1`);
    expect(names()).toBe('e');
    click(`${c.marks.debt} 1`);
    fireEvent.click(screen.getByRole('radio', { name: 'Hammasi 8' }));
    expect(names()).toBe('abcdefgh');
  });

  it('oyna: arxiv soni bilan, fan, tartib; belgida nechta tanlangani; «Tozalash»', () => {
    open();
    click(c.filters);
    expect(sheet().getByRole('radio', { name: `${c.status.archived} 36` })).toBeTruthy();
    fireEvent.click(sheet().getByRole('radio', { name: 'Matematika' }));
    fireEvent.click(sheet().getByRole('radio', { name: c.sorts.debt }));
    fireEvent.click(sheet().getByRole('button', { name: 'Koʻrsatish · 2' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(names()).toBe('eg');
    click(c.filtersOn.replace('{n}', '2'));
    fireEvent.click(sheet().getByRole('button', { name: c.reset }));
    expect(names()).toBe('abcdefgh');
  });

  it('arxivda guruh va ota-ona tugmalari yoʻq; Telegram «Orqaga» avval oynani yopadi', () => {
    const wa = open();
    click(c.filters);
    fireEvent.click(sheet().getByRole('radio', { name: `${c.status.archived} 36` }));
    expect(sheet().queryByText(c.course)).toBeNull();
    expect(wa.BackButton.visible).toBe(true);
    act(() => wa.BackButton.click());
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(wa.BackButton.visible).toBe(false);
    expect(screen.getByRole('heading', { level: 1, name: c.archiveTitle })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Ota-onasiz/ })).toBeNull();
  });

  it('qarz ruxsati yoʻq: qarzdor belgisi va tartibi ham yoʻq', () => {
    open({ debts: 'denied' });
    expect(screen.queryByRole('button', { name: /Qarzdor/ })).toBeNull();
    click(c.filters);
    expect(sheet().queryByRole('radio', { name: c.sorts.debt })).toBeNull();
  });

  it('«Fan boʻyicha» — fan sarlavhalari; fani yoʻqlar alohida', () => {
    open({}, { sort: 'course' });
    const titles = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
    expect(titles).toEqual(['Kimyo', c.noCourse]);
  });
});

describe('MS-04 holatlar', () => {
  it('boʻsh: filtrda va qidiruvda boshqa gap; arxivda topilsa — bir bosishda oʻtiladi', () => {
    open({}, { q: 'Zzz' });
    expect(screen.getByText(t.search.notFound)).toBeTruthy();
    cleanup();
    open({ elsewhere: 2 }, { q: 'Zzz' });
    expect(screen.queryByText(t.search.notFound)).toBeNull();
    fireEvent.click(screen.getByText('Arxivda 2 ta topildi'));
    expect(screen.getByRole('heading', { level: 1, name: c.archiveTitle })).toBeTruthy();
  });

  it('yuklanmoqda; T-187: yangilanayotganda eski roʻyxat xira', () => {
    open({ view: undefined });
    expect(screen.getByRole('status', { name: t.states.loading })).toBeTruthy();
    cleanup();
    open({ refreshing: true });
    expect(screen.getByRole('status').textContent).toBe(c.refreshing);
    expect(document.querySelector('[aria-busy="true"]')).not.toBeNull();
  });

  it('ruxsati yoʻq xodimda «Yangi» va «Ulash» yoʻq', () => {
    open({ onNew: undefined, onInvite: undefined });
    expect(screen.queryByRole('button', { name: c.addLabel })).toBeNull();
    expect(screen.queryByText(c.invite)).toBeNull();
  });
});

describe('Server qidiruvi (toʻlov sahifasi uchun)', () => {
  it('faqat 2+ belgida; cursor', () => {
    expect(studentListUrl({ q: 'A' }, null)).toBe('/students?limit=20&sort=name&status=active');
    expect(studentListUrl({ q: 'Ali' }, 'abc')).toBe(
      '/students?limit=20&sort=name&status=active&q=Ali&cursor=abc',
    );
  });
});
