import { webMessages as t } from '@lg/i18n';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TestFormDrawer } from './w19-test-form.js';

afterEach(cleanup);
const ff = t.tests.form;

describe('T-302: W-19 boʻlimli test yaratish', () => {
  it('boʻlimlar bilan — maks. ball yigʻindi', () => {
    const onSubmit = vi.fn();
    render(<TestFormDrawer today="2026-12-06" onSubmit={onSubmit} onClose={vi.fn()} />);
    fireEvent.change(screen.getByLabelText(ff.titleLabel), { target: { value: 'Mock' } });
    fireEvent.click(screen.getByText(ff.addSection));
    fireEvent.click(screen.getByText(ff.addSection));
    const names = screen.getAllByLabelText(ff.sectionName);
    const maxes = screen.getAllByLabelText(ff.sectionMax);
    fireEvent.change(names[0]!, { target: { value: 'Reading' } });
    fireEvent.change(maxes[0]!, { target: { value: '40' } });
    fireEvent.change(names[1]!, { target: { value: 'Writing' } });
    fireEvent.change(maxes[1]!, { target: { value: '20' } });
    expect((screen.getByLabelText(ff.maxLabel) as HTMLInputElement).value).toBe('60');
    fireEvent.click(screen.getByText(ff.submit));
    expect(onSubmit).toHaveBeenCalledWith({
      title: 'Mock',
      date: '2026-12-06',
      maxScore: 60,
      sections: [
        { name: 'Reading', maxScore: 40 },
        { name: 'Writing', maxScore: 20 },
      ],
    });
  });

  it('notoʻgʻri boʻlim — yuborilmaydi, xato koʻrinadi', () => {
    const onSubmit = vi.fn();
    render(<TestFormDrawer today="2026-12-06" onSubmit={onSubmit} onClose={vi.fn()} />);
    fireEvent.change(screen.getByLabelText(ff.titleLabel), { target: { value: 'Mock' } });
    fireEvent.click(screen.getByText(ff.addSection));
    fireEvent.click(screen.getByText(ff.submit));
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByText(ff.sectionInvalid)).toBeTruthy();
  });

  it('boʻlimsiz — avvalgidek', () => {
    const onSubmit = vi.fn();
    render(<TestFormDrawer today="2026-12-06" onSubmit={onSubmit} onClose={vi.fn()} />);
    fireEvent.change(screen.getByLabelText(ff.titleLabel), { target: { value: 'Quiz' } });
    fireEvent.click(screen.getByText(ff.submit));
    expect(onSubmit).toHaveBeenCalledWith({
      title: 'Quiz',
      date: '2026-12-06',
      maxScore: 100,
      sections: [],
    });
  });
});
