import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ActionSheet } from './action-sheet.js';
import { BottomSheet } from './bottom-sheet.js';
import { QrCode } from './qr-code.js';

function screenIs(wide: boolean) {
  vi.stubGlobal('matchMedia', (q: string) => ({
    matches: wide && q.includes('min-width'),
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
}

function Page({ field = false }: { field?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)}>Ochish</button>
      {open && (
        <BottomSheet label="Oyna" onClose={() => setOpen(false)}>
          {field && <input type="text" aria-label="Kod" />}
          <button>Birinchi</button>
          <button>Oxirgi</button>
        </BottomSheet>
      )}
    </>
  );
}

const button = (name: string) => screen.getByRole('button', { name });
const tab = (shiftKey = false) =>
  fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Tab', shiftKey });
function openPage(field = false) {
  render(<Page field={field} />);
  button('Ochish').focus();
  fireEvent.click(button('Ochish'));
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('T-558: kompyuterda oyna klaviatura bilan', () => {
  beforeEach(() => screenIs(true));

  it('fokus oynaga tushadi, Tab ichida aylanadi', () => {
    openPage();
    expect(document.activeElement).toBe(screen.getByRole('dialog'));
    tab(true);
    expect(document.activeElement).toBe(button('Oxirgi'));
    tab();
    expect(document.activeElement).toBe(button('Birinchi'));
  });

  it('yozish maydoni bor — fokus oʻshanda; Esc yopadi va fokus ochgan tugmaga qaytadi', () => {
    openPage(true);
    expect(document.activeElement).toBe(screen.getByLabelText('Kod'));
    fireEvent.keyDown(screen.getByLabelText('Kod'), { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(button('Ochish'));
  });

  it('amallar oynasi ham fokusni oladi', () => {
    render(<ActionSheet open actions={[]} cancelLabel="Bekor qilish" onClose={vi.fn()} />);
    expect(document.activeElement).toBe(screen.getByRole('dialog'));
  });

  it('kattalashtirilgan QR ustida Esc — faqat QR yopiladi, ostidagi oyna qoladi', async () => {
    const onClose = vi.fn();
    render(
      <BottomSheet label="Taklif" onClose={onClose}>
        <QrCode
          value="https://t.me/x"
          label="QR"
          title="QR"
          closeLabel="Yopish"
          failedText="Xato"
        />
      </BottomSheet>,
    );
    fireEvent.click(await screen.findByRole('button', { name: 'QR' }));
    expect(screen.getAllByRole('dialog')).toHaveLength(2);
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledOnce();
  });
});

it('T-558: telefonda fokus joyida qoladi — klaviatura oʻzidan-oʻzi ochilmaydi', () => {
  screenIs(false);
  openPage(true);
  expect(document.activeElement).toBe(button('Ochish'));
});
