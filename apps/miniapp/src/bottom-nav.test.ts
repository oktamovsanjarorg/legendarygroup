import { ROLE_PERMISSIONS, type RoleCode } from '@lg/contracts';
import type { BottomState } from '@lg/ui-tg';
import { describe, expect, it } from 'vitest';
import { type BottomMode, bottomMode } from './bottom-nav.js';
import { tabsFor } from './tabs.js';

const none: BottomState = { main: null, secondary: null, busy: false, unsaved: false };
const button = {
  text: 'Saqlash',
  disabled: false,
  loading: false,
  visible: true,
  alone: false,
  danger: false,
  press: () => undefined,
};
const INNER: Record<RoleCode, readonly string[]> = {
  director: ['/staff/student/1', '/staff/groups/1', '/settings'],
  admin: ['/staff/student/1', '/staff/calendar', '/settings'],
  teacher: ['/group/1', '/results/overview', '/lesson/1'],
  student: ['/schedule', '/tests/1/result', '/settings'],
  guardian: ['/schedule', '/receipt/7', '/child-test/1'],
};
const mode = (role: RoleCode, path: string, o: Partial<BottomState> = {}, more = {}) =>
  bottomMode({
    path,
    tabs: tabsFor(role, ROLE_PERMISSIONS[role]),
    state: { ...none, ...o },
    typing: false,
    last: 'menu' as BottomMode,
    ...more,
  });

describe('Pastda nima turadi (T-565): hamma rolda bir xil', () => {
  for (const role of Object.keys(INNER) as RoleCode[])
    it(`${role}: tugmasi yoʻq sahifada menyu, tugmasi borida «Asosiy» + tugma`, () => {
      expect(mode(role, '/')).toBe('menu');
      for (const path of INNER[role]) {
        expect([path, mode(role, path)]).toEqual([path, 'menu']);
        expect([path, mode(role, path, { main: button })]).toEqual([path, 'action']);
        expect(mode(role, path, { main: { ...button, visible: false } })).toBe('menu');
      }
    });

  it('faqat ikkinchi amal koʻrinsa ham — tugmali qator', () => {
    expect(mode('admin', '/staff/rooms/1', { secondary: button })).toBe('action');
  });

  it('ochiq suhbatda hech narsa yoʻq; yangi xabar sahifasida — menyu', () => {
    expect(mode('admin', '/staff/chat/7')).toBe('none');
    expect(mode('guardian', '/chat')).toBe('none');
    expect(mode('student', '/tickets')).toBe('none');
    expect(mode('admin', '/staff/chat/new')).toBe('menu');
  });

  it('klaviatura ochiq: menyu yashirin, tugma qoladi', () => {
    expect(mode('admin', '/staff/search', {}, { typing: true })).toBe('none');
    expect(mode('admin', '/staff/new', { main: button }, { typing: true })).toBe('action');
  });

  it('maʼlumot kelguncha oldingi koʻrinish qoladi, tab sahifasida — darhol menyu', () => {
    const last = { last: 'action' };
    expect(mode('admin', '/staff/groups/1', { busy: true }, last)).toBe('action');
    expect(mode('admin', '/staff/groups/1', { busy: true })).toBe('menu');
    expect(mode('admin', '/staff/groups/1', {}, last)).toBe('menu');
    expect(mode('admin', '/staff/search', { busy: true }, last)).toBe('menu');
  });
});
