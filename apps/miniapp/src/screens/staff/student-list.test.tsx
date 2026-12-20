import { miniappMessages as t } from '@lg/i18n';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_FILTERS, studentCountsUrl, studentListUrl } from '../../data/staff-students.js';
import { type StudentListViewProps, StudentListView } from './student-list.js';

afterEach(cleanup);
const c = t.students;
const C1 = '11111111-1111-4111-8111-111111111111';

const view = (over: Partial<StudentListViewProps> = {}) => {
  const p: StudentListViewProps = {
    filters: DEFAULT_FILTERS,
    courses: [
      { id: C1, name: 'Robototexnika' },
      { id: 'c2', name: 'Kimyo' },
    ],
    items: [
      {
        id: 's1',
        code: 'LG-10001',
        name: 'Ali Valiyev',
        phone: '',
        groups: ['Robo 1'],
        debt: 650_000n,
      },
    ],
    loading: false,
    hasMore: true,
    loadingMore: false,
    onFilters: vi.fn(),
    onMore: vi.fn(),
    onOpen: vi.fn(),
    ...over,
  };
  render(<StudentListView {...p} />);
  return p;
};

describe('MS-04 Oʻquvchilar roʻyxati (T-177)', () => {
  it('soʻrov: tartib, holat, fan; qidiruv faqat 2+ belgida; cursor', () => {
    expect(studentListUrl(DEFAULT_FILTERS, null)).toBe(
      '/students?limit=20&sort=name&status=active',
    );
    const url = studentListUrl(
      { ...DEFAULT_FILTERS, q: 'Ali', courseId: C1, sort: 'code', status: 'archived' },
      'abc',
    );
    expect(url).toBe(
      `/students?limit=20&sort=code&status=archived&q=Ali&courseId=${C1}&cursor=abc`,
    );
    expect(studentListUrl({ ...DEFAULT_FILTERS, q: 'A' }, null)).not.toContain('q=');
  });

  it('fan, tartib va arxiv filtrlari; «Yana koʻrsatish» — keyingi sahifa; bosilsa — ochiladi', () => {
    const p = view();
    fireEvent.change(screen.getByLabelText(c.course), { target: { value: C1 } });
    expect(p.onFilters).toHaveBeenCalledWith({ ...DEFAULT_FILTERS, courseId: C1 });
    fireEvent.change(screen.getByLabelText(c.sort), { target: { value: 'newest' } });
    expect(p.onFilters).toHaveBeenCalledWith({ ...DEFAULT_FILTERS, sort: 'newest' });
    fireEvent.click(screen.getByRole('radio', { name: t.studentTabs.tabs.archived }));
    expect(p.onFilters).toHaveBeenCalledWith({ ...DEFAULT_FILTERS, status: 'archived' });
    fireEvent.click(screen.getByRole('button', { name: c.more }));
    expect(p.onMore).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByText('Ali Valiyev'));
    expect(p.onOpen).toHaveBeenCalledWith(expect.objectContaining({ id: 's1' }));
  });

  it('T-524: faol · guruhsiz · arxiv — soni bilan; guruhsiz soʻrovi group=none', () => {
    const p = view({ counts: { active: 40, noGroup: 5, archived: 12 } });
    expect(screen.getByRole('radio', { name: `${t.studentTabs.tabs.active} 40` })).toBeTruthy();
    fireEvent.click(screen.getByRole('radio', { name: `${t.studentTabs.tabs.noGroup} 5` }));
    expect(p.onFilters).toHaveBeenCalledWith({ ...DEFAULT_FILTERS, status: 'noGroup' });
    expect(studentListUrl({ ...DEFAULT_FILTERS, status: 'noGroup' }, null)).toBe(
      '/students?limit=20&sort=name&status=active&group=none',
    );
    expect(studentCountsUrl({ ...DEFAULT_FILTERS, q: 'Ali', courseId: C1 })).toBe(
      `/students/counts?q=Ali&courseId=${C1}`,
    );
  });

  it('T-524: fan — guruh yorligʻidan; guruh filtri — toza nom; bitta kurs boʻlsa fan filtri yoʻq', () => {
    const p = view({
      courses: [{ id: C1, name: '1-guruh' }],
      subjects: ['Kimyo'],
      groups: [
        { id: 'g1', name: 'Kimyo (1-guruh)' },
        { id: 'g2', name: 'Kimyo (2-guruh)' },
      ],
    });
    expect(screen.queryByRole('option', { name: '1-guruh' })).toBeNull();
    fireEvent.change(screen.getByLabelText(c.course), { target: { value: 'Kimyo' } });
    expect(p.onFilters).toHaveBeenCalledWith({ ...DEFAULT_FILTERS, subject: 'Kimyo' });
    fireEvent.change(screen.getByLabelText(t.studentTabs.group), { target: { value: 'g2' } });
    expect(p.onFilters).toHaveBeenCalledWith({ ...DEFAULT_FILTERS, groupId: 'g2' });
    cleanup();
    view({ courses: [{ id: C1, name: '1-guruh' }] });
    expect(screen.queryByLabelText(c.course)).toBeNull();
    expect(studentListUrl({ ...DEFAULT_FILTERS, subject: 'Kimyo', groupId: 'g2' }, null)).toBe(
      '/students?limit=20&sort=name&status=active&subject=Kimyo&groupId=g2',
    );
  });

  it('T-318 «Ota-ona botda emas»: soʻrovda parentBot=missing, izoh — qanday taklif qilish', () => {
    expect(studentListUrl({ ...DEFAULT_FILTERS, noParentBot: true }, null)).toBe(
      '/students?limit=20&sort=name&status=active&parentBot=missing',
    );
    const p = view();
    expect(screen.queryByText(t.parentBot.hint)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: t.parentBot.filter }));
    expect(p.onFilters).toHaveBeenCalledWith({ ...DEFAULT_FILTERS, noParentBot: true });
    cleanup();
    view({ filters: { ...DEFAULT_FILTERS, noParentBot: true } });
    expect(screen.getByText(t.parentBot.hint)).toBeTruthy();
  });

  it('fan tanlangan boʻlsa — «Barcha fanlar» qaytaradi', () => {
    const p = view({ filters: { ...DEFAULT_FILTERS, courseId: C1 } });
    fireEvent.change(screen.getByLabelText(c.course), { target: { value: 'all' } });
    expect(p.onFilters).toHaveBeenCalledWith(DEFAULT_FILTERS);
  });

  it('boʻsh: filtr boʻyicha — «Oʻquvchi yoʻq»; qidiruvda — «topilmadi»', () => {
    view({ items: [], hasMore: false });
    expect(screen.getByText(c.empty)).toBeTruthy();
    cleanup();
    view({ items: [], hasMore: false, filters: { ...DEFAULT_FILTERS, q: 'Zzz' } });
    expect(screen.getByText(t.search.notFound)).toBeTruthy();
  });

  it('T-187: «Fan boʻyicha» — fan sarlavhalari; fani yoʻqlar alohida boʻlimda', () => {
    const p = view();
    fireEvent.change(screen.getByLabelText(c.sort), { target: { value: 'course' } });
    expect(p.onFilters).toHaveBeenCalledWith({ ...DEFAULT_FILTERS, sort: 'course' });
    cleanup();
    const hit = (id: string, name: string, course: string | null) => ({
      id,
      code: id,
      name,
      phone: '',
      groups: [],
      debt: 0n,
      course,
    });
    view({
      filters: { ...DEFAULT_FILTERS, sort: 'course' },
      items: [
        hit('a', 'Ali', 'Arab tili'),
        hit('b', 'Bek', 'Arab tili'),
        hit('c', 'Vali', 'IELTS'),
        hit('d', 'Gani', null),
      ],
    });
    const titles = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
    expect(titles).toEqual(['Arab tili', 'IELTS', c.noCourse]);
    expect(studentListUrl({ ...DEFAULT_FILTERS, sort: 'course' }, null)).toContain('sort=course');
  });

  it('T-187: tartib almashganda eski roʻyxat xira va «Yangilanmoqda…»', () => {
    view({ refreshing: true });
    expect(screen.getByRole('status').textContent).toBe(c.refreshing);
    expect(document.querySelector('[aria-busy="true"]')).not.toBeNull();
  });
});
