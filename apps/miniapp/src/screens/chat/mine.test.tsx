import { miniappMessages as t } from '@lg/i18n';
import { TelegramProvider } from '@lg/ui-tg';
import { createFakeWebApp } from '@lg/ui-tg/testing';
import { cleanup, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { myChat } from './chat-mock.js';
import { MyChatView } from './mine.js';

afterEach(cleanup);
const c = t.chat;
const wrap = (ui: ReactNode) =>
  render(<TelegramProvider webApp={createFakeWebApp()}>{ui}</TelegramProvider>);
const noop = () => undefined;
const TODAY = '2026-12-12';

describe('MG-12 / M-STU-05 Oʻz yozishmam', () => {
  it('xodim javobi «Markaz» nomi bilan; boʻsh holatda yoʻriqnoma', () => {
    wrap(
      <MyChatView
        chat={myChat}
        role="guardian"
        text=""
        busy={false}
        today={TODAY}
        onText={noop}
        onSend={noop}
      />,
    );
    expect(screen.getByText(c.mine.guardianTitle)).toBeTruthy();
    expect(screen.getByText(c.mine.center)).toBeTruthy();
    cleanup();
    wrap(
      <MyChatView
        chat={{ items: [] }}
        role="student"
        text=""
        busy={false}
        today={TODAY}
        onText={noop}
        onSend={noop}
      />,
    );
    expect(screen.getByText(c.mine.studentTitle)).toBeTruthy();
    expect(screen.getByText(c.mine.emptyTitle)).toBeTruthy();
    expect(screen.getByText(c.mine.emptyHintStudent)).toBeTruthy();
    expect(screen.getByRole('button', { name: c.send }).hasAttribute('disabled')).toBe(true);
  });
});
