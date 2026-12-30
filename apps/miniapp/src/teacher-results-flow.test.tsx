import { resultsMessages as r } from '@lg/i18n';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from './app.js';
import { resetResultsPeriod } from './data/results-period.js';
import { attentionMock, overviewMock } from './screens/results/results-mock.js';
import { appWebApp } from './test-webapp.js';
import { CLOCK, json } from './teacher-flow-helpers.test-util.js';

afterEach(() => {
  cleanup();
  resetResultsPeriod();
  vi.unstubAllGlobals();
});

function stubApi(role: 'teacher' | 'director') {
  const calls: string[] = [];
  vi.stubGlobal('fetch', async (url: string) => {
    const path = String(url).replace('/api', '');
    calls.push(path);
    const user = { id: 'u1', fullName: 'X', roles: [role], activeRole: role };
    if (path === '/auth/telegram') return json(200, { next: 'done', accessToken: 't', user });
    if (path === '/auth/me')
      return json(200, {
        ...user,
        phone: '+998901112233',
        permissions: ['group.view', 'results.view'],
      });
    if (path.startsWith('/results/overview?')) return json(200, overviewMock);
    if (path.startsWith('/results/attention?')) return json(200, attentionMock);
    return json(404, { code: 'NOT_FOUND' });
  });
  return calls;
}

describe('T-219 «Natijalar» rolga qarab', () => {
  it('ustoz: oʻz guruhlari, kesim tanlovi yoʻq, soʻrov faqat guruh kesimida', async () => {
    const calls = stubApi('teacher');
    render(<App webApp={appWebApp({ startParam: 'nat' })} clock={CLOCK} />);
    expect(await screen.findByRole('heading', { name: r.ui.teacherTitle })).toBeTruthy();
    expect(await screen.findByText('Ingliz tili B1')).toBeTruthy();
    expect(screen.queryByRole('radio', { name: r.byShort.course })).toBeNull();
    const overview = calls.filter((c) => c.startsWith('/results/overview?'));
    expect(overview.every((c) => c.includes('by=group'))).toBe(true);
  });

  it('director: avvalgidek kesim tanlovi bor', async () => {
    stubApi('director');
    render(<App webApp={appWebApp({ startParam: 'nat' })} clock={CLOCK} />);
    expect(await screen.findByRole('radio', { name: r.byShort.course })).toBeTruthy();
    expect(screen.queryByText(r.ui.teacherTitle)).toBeNull();
  });
});
