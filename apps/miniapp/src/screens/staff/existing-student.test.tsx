import type { StudentListRow } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ExistingStudentNotice } from './existing-student.js';

afterEach(cleanup);

describe('45-band: «Bu oʻquvchi bazada bor — guruhga qoʻshasizmi?»', () => {
  it('mos oʻquvchi va guruhlari; bosilsa — bazadagisini guruhga qoʻshish', () => {
    const onAdd = vi.fn();
    const s = {
      id: 's1',
      fullName: 'Aliyeva Jasmina',
      phone: null,
      groups: [{ id: 'g', name: 'Matematika 5' }],
    } as unknown as StudentListRow;
    render(<ExistingStudentNotice matches={[s]} onAddToGroup={onAdd} />);
    expect(screen.getByText(t.staffExisting.title)).toBeTruthy();
    expect(screen.getByText('Matematika 5')).toBeTruthy();
    fireEvent.click(screen.getByText('Aliyeva Jasmina'));
    expect(onAdd).toHaveBeenCalledWith('s1');
  });

  it('mos yoʻq — hech narsa chizilmaydi', () => {
    const { container } = render(<ExistingStudentNotice matches={[]} onAddToGroup={vi.fn()} />);
    expect(container.firstChild).toBeNull();
  });
});
