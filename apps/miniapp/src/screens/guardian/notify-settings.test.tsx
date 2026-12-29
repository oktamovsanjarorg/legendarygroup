import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NOTIFY_SETTINGS } from './notify-settings.mock.js';
import { NotifySettingsView } from './notify-settings.js';

afterEach(cleanup);
const row = (name: string) => screen.getByRole('button', { name: new RegExp(`^${name} `) });

describe('C-04 ota-ona: farzand boʻyicha xabarlar (T-266)', () => {
  it('Alining oʻchirilgan turi koʻrinadi; bosilsa — yoqish soʻrovi', () => {
    const onChange = vi.fn();
    render(<NotifySettingsView data={NOTIFY_SETTINGS} onChange={onChange} />);
    expect(row('Ustoz izohi').textContent).toContain('Oʻchirilgan');
    fireEvent.click(screen.getByText('Ustoz izohi'));
    expect(onChange).toHaveBeenCalledWith({
      child: { studentId: 'c1', type: 'grade_recorded', enabled: true },
    });
  });

  it('boshqa farzand tanlansa — uning sozlamalari; kun tanlansa — weeklyReportDay', () => {
    const onChange = vi.fn();
    render(<NotifySettingsView data={NOTIFY_SETTINGS} onChange={onChange} />);
    fireEvent.click(screen.getByRole('tab', { name: 'Laylo' }));
    expect(row('Ustoz izohi').textContent).toContain('Yoqilgan');
    fireEvent.click(screen.getByRole('radio', { name: 'Ch' }));
    expect(onChange).toHaveBeenCalledWith({ weeklyReportDay: 3 });
  });
});
