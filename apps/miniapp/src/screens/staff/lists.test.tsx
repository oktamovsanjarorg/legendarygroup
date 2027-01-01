import { miniappMessages as t } from '@lg/i18n';
import { TelegramProvider } from '@lg/ui-tg';
import { createFakeWebApp, type FakeWebApp } from '@lg/ui-tg/testing';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { annReady, emptyAnn } from '../../data/staff-announcements.js';
import { diffText, headline, targetText } from '../../data/audit-look.js';
import { retryable, undeliveredReason } from '../../data/staff-undelivered.js';
import { blockedCount, matches, unreached } from '../../data/unreached.js';
import { AnnFormView, AnnouncementView } from './announcements.js';
import { AuditRecord } from './audit-sheet.js';
import { AuditLogList } from './audit.js';
import { annStats, auditItem, undeliveredItem } from './lists-mock.js';
import { UnreachedView, type UnreachedViewProps } from './unreached.js';

afterEach(cleanup);
const wrap = (ui: ReactNode): FakeWebApp => {
  const wa = createFakeWebApp();
  render(<TelegramProvider webApp={wa}>{ui}</TelegramProvider>);
  return wa;
};
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const noop = () => undefined;

describe('MS-15 Eʼlon (T-139)', () => {
  const form = {
    ...emptyAnn,
    targetType: 'group' as const,
    targetId: 'g1',
    title: 'Dars',
    body: 'Ertaga 15:00',
  };
  const view = (over: object) => (
    <AnnFormView
      form={form}
      groups={[{ id: 'g1', name: 'A1' }]}
      courses={[{ id: 'c1', name: 'Ingliz tili' }]}
      count={12}
      file={{ kind: 'empty' }}
      sending={false}
      onForm={noop}
      onPickFile={noop}
      onSend={noop}
      {...over}
    />
  );

  it('auditoriya, matn va kamida bitta qabul qiluvchi shart', () => {
    expect(annReady(form, 12)).toBe(true);
    expect(annReady(form, 0)).toBe(false);
    expect(annReady({ ...form, targetId: null }, 12)).toBe(false);
    expect(annReady({ ...form, targetType: 'all', targetId: null }, 12)).toBe(true);
    expect(annReady({ ...form, targetId: null, groupIds: ['g1', 'g2'] }, 12)).toBe(true);
    expect(annReady({ ...form, body: ' abc ' }, 12)).toBe(false);
  });

  it('yuborish — soni bilan tasdiq; fayl yuklanayotganda yopiq', () => {
    const onSend = vi.fn();
    const wa = wrap(view({ onSend }));
    act(() => wa.MainButton.click());
    expect(onSend).not.toHaveBeenCalled();
    expect(screen.getByText(t.staffAnn.confirm.replace('{n}', '12'))).toBeTruthy();
    fireEvent.click(button(t.staffAnn.send));
    expect(onSend).toHaveBeenCalledOnce();
    cleanup();
    const up = wrap(view({ file: { kind: 'uploading', name: 'a', percent: 1 } }));
    expect(up.MainButton.params.is_active).toBe(false);
  });

  it('auditoriya almashsa — tanlangan guruh tozalanadi', () => {
    const onForm = vi.fn();
    wrap(view({ onForm }));
    fireEvent.click(button(t.staffAnn.pills.course));
    expect(onForm).toHaveBeenCalledWith(
      expect.objectContaining({ targetType: 'course', targetId: null }),
    );
  });

  it('yetmaganga qoʻngʻiroq havolasi', () => {
    wrap(<AnnouncementView stats={annStats} today="2026-12-20" />);
    expect(screen.getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual([
      'tel:+998901230001',
    ]);
  });
});

describe('T-523 Ommaviy xabar va botni bloklaganlar', () => {
  const form = { ...emptyAnn, title: 'Dars', body: 'Shanba 09:00' };
  const view = (over: object) => (
    <AnnFormView
      form={form}
      groups={[{ id: 'g1', name: 'A1' }]}
      courses={[]}
      places={['Chelak']}
      count={12}
      blocked={2}
      file={{ kind: 'empty' }}
      sending={false}
      onForm={noop}
      onPickFile={noop}
      onSend={noop}
      {...over}
    />
  );

  it('tugmada yetib boradiganlar soni, eslatmada bloklaganlar; tasdiq ham shu son', () => {
    const wa = wrap(view({}));
    expect(screen.getByText(t.staffAnn.blockedNote.replace('{m}', '2'))).toBeTruthy();
    expect(wa.MainButton.params.text).toBe(t.staffAnn.sendTo.replace('{n}', '10'));
    act(() => wa.MainButton.click());
    expect(screen.getByText(t.staffAnn.confirm.replace('{n}', '10'))).toBeTruthy();
  });

  it('rejalashtirilgan — «Rejalashtirish» va vaqt bilan tasdiq', () => {
    const wa = wrap(view({ form: { ...form, scheduleAt: '2026-12-26T09:00' } }));
    expect(wa.MainButton.params.text).toBe(t.staffAnn.scheduleAction);
    act(() => wa.MainButton.click());
    expect(
      screen.getByText(
        t.staffAnn.confirmLater.replace('{at}', '2026-12-26 09:00').replace('{n}', '10'),
      ),
    ).toBeTruthy();
  });

  it('bir nechta guruh belgilanadi, filial filtri tanlanadi', () => {
    const onForm = vi.fn();
    wrap(view({ form: { ...form, targetType: 'group' }, onForm }));
    fireEvent.click(button(t.staffAnn.pickGroup));
    fireEvent.click(screen.getByRole('checkbox', { name: /A1/ }));
    expect(onForm).toHaveBeenCalledWith(expect.objectContaining({ groupIds: ['g1'] }));
    cleanup();
    wrap(view({ onForm }));
    fireEvent.click(button(t.staffAnn.pills.place));
    expect(onForm).toHaveBeenLastCalledWith(expect.objectContaining({ place: 'Chelak' }));
  });
});

describe('MS-26 Yetib bormagan xabarlar (T-155)', () => {
  const unlinked = {
    ...undeliveredItem,
    id: 'n2',
    status: 'failed' as const,
    failedReason: 'NO_TELEGRAM',
    retryable: false,
  };

  it('sabab; ulanmagan — qayta yuborilmaydi', () => {
    expect(undeliveredReason(undeliveredItem)).toBe(t.undelivered.reasons.blocked);
    expect(undeliveredReason(unlinked)).toBe(t.undelivered.reasons.notLinked);
    expect(retryable([undeliveredItem, unlinked]).map((x) => x.id)).toEqual(['n1']);
  });

  const nodira = {
    userId: undeliveredItem.userId,
    kind: 'guardian' as const,
    name: 'Aliyeva Nodira',
    phone: '+998901234567',
    studentNames: ['Aliyev Vali'],
    studentIds: ['s1'],
    groups: ['IELTS A1'],
    blockedAt: '2026-12-18T06:00:00.000Z',
  };
  const view = (people: ReturnType<typeof unreached>, on: Partial<UnreachedViewProps> = {}) => (
    <UnreachedView
      people={people}
      filter="all"
      busy={false}
      onFilter={noop}
      onRetry={noop}
      onStudent={noop}
      {...on}
    />
  );

  it('bir odam — bitta qator; qoʻngʻiroq qatorda; oynada karta va qayta yuborish', () => {
    const people = unreached([], [{ ...undeliveredItem, person: nodira }]);
    expect(people).toHaveLength(1);
    const onRetry = vi.fn();
    const onStudent = vi.fn();
    wrap(view(people, { onRetry, onStudent }));
    expect(screen.getByText('Aliyev Valining ota-onasi · IELTS A1')).toBeTruthy();
    expect(screen.getByRole('link').getAttribute('href')).toBe('tel:+998901234567');
    fireEvent.click(button(/^Aliyeva Nodira/));
    fireEvent.click(button(new RegExp(t.undelivered.card)));
    fireEvent.click(button(t.undelivered.retry));
    expect(onRetry).toHaveBeenCalledWith(['n1']);
  });

  const person = {
    kind: 'guardian' as const,
    studentNames: ['Aliyev Vali'],
    studentIds: ['s1'],
    groups: ['IELTS A1'],
  };
  const old = { ...undeliveredItem, person };

  it('«Bloklagan» — faqat hozir bloklagan; eski `blocked` xabar «Yetmagan»ga tushadi', () => {
    const [p] = unreached([], [old]);
    expect([p?.blocked, p?.failed]).toEqual([false, true]);
    expect(matches(p!, 'blocked')).toBe(false);
  });

  it('soni «Bugun» kartasi bilan bir xil: ham ota-ona, ham oʻquvchi — bitta', () => {
    const both = [nodira, { ...nodira, kind: 'student' as const, studentNames: [] }];
    const other = { ...nodira, userId: 'u2', kind: 'student' as const, studentNames: [] };
    const items = [...both, other];
    const people = unreached(items, [old]);
    expect(blockedCount(items)).toBe(2);
    expect(people.filter((x) => matches(x, 'blocked'))).toHaveLength(2);
    expect(people[0]?.about).toBe('Aliyev Valining ota-onasi · IELTS A1');
  });

  it('hamma qatorda bir xil izoh; xodimda — sabab va tur', () => {
    const [a] = unreached([], [old]);
    expect(a?.about).toBe('Aliyev Valining ota-onasi · IELTS A1');
    expect(a?.students).toEqual([{ id: 's1', name: 'Aliyev Vali' }]);
    const [staff] = unreached([], [undeliveredItem]);
    expect(staff?.about).toBe(
      `${t.undelivered.reasons.blocked} · ${t.undelivered.types.billing_reminder}`,
    );
  });

  it('bloklaganga qayta yuborish yoʻq: na pastki tugma, na oynadagi', () => {
    const wa = wrap(view(unreached([nodira], [old])));
    expect(wa.MainButton.params.is_visible).not.toBe(true);
    fireEvent.click(button(/^Aliyeva Nodira/));
    expect(screen.queryByRole('button', { name: t.undelivered.retry })).toBeNull();
  });

  it('pastki tugmada faqat bloklamaganlarning xabari', () => {
    const onRetry = vi.fn();
    const ok = { ...old, id: 'n3', userId: 'u3', userName: 'Boshqa Odam' };
    const wa = wrap(view(unreached([nodira], [old, ok]), { onRetry }));
    expect(wa.MainButton.params.text).toBe(t.undelivered.retryAll.replace('{n}', '1'));
    act(() => wa.MainButton.click());
    expect(onRetry).toHaveBeenCalledWith(['n3']);
  });

  it('faqat bloklagan, bitta farzandli — bosilsa toʻgʻri kartaga; filtr', () => {
    const onStudent = vi.fn();
    wrap(view(unreached([nodira], []), { onStudent }));
    fireEvent.click(button(/^Aliyeva Nodira/));
    expect(onStudent).toHaveBeenCalledWith('s1');
    cleanup();
    wrap(view(unreached([nodira], []), { filter: 'failed' }));
    expect(screen.getByText(t.undelivered.empty)).toBeTruthy();
  });
});

describe('MS-33 Audit (T-162)', () => {
  it('amal nomi oʻzbekcha; nomaʼlum kod — oʻzi', () => {
    wrap(
      <AuditLogList
        items={[auditItem, { ...auditItem, id: 'x9', action: 'new.code' }]}
        today="2026-11-24"
        filter="all"
        hasMore={false}
        onFilter={noop}
        onMore={noop}
        onOpen={noop}
      />,
    );
    expect(screen.getByText(t.auditActions['billing.discount.set'])).toBeTruthy();
    expect(screen.getByText('new.code')).toBeTruthy();
  });

  it('diff: oldin → keyin', () => {
    expect(diffText(null)).toBe('—');
    expect(diffText({ a: 1 })).toBe('{"a":1}');
    wrap(<AuditRecord item={auditItem} today="2026-11-24" />);
    expect(screen.getByText('Chegirma, %')).toBeTruthy();
    expect(screen.getByText('10%')).toBeTruthy();
    expect(screen.getByText(t.audit.actor)).toBeTruthy();
  });

  it('T-620: kimga va qancha — roʻyxatda; oʻquvchi bosilsa kartasi ochiladi', () => {
    const onStudent = vi.fn();
    const item = {
      ...auditItem,
      subject: { studentId: 's1', name: 'Sinov Oʻquvchi', detail: '9-A' },
      diff: [
        { field: 'discountPercent', before: 0, after: 10 },
        { field: 'reason', before: null, after: 'aʼlochi' },
      ],
    };
    expect([headline(item), targetText(item)]).toEqual(['10%', 'Sinov Oʻquvchi']);
    wrap(<AuditRecord item={item} today="2026-11-25" onStudent={onStudent} />);
    expect(screen.getByText(new RegExp(`^${t.audit.yesterday}, `))).toBeTruthy();
    expect(screen.getByText(t.audit.reasonLine.replace('{text}', 'aʼlochi'))).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Sinov Oʻquvchi/ }));
    expect(onStudent).toHaveBeenCalledWith('s1');
  });
});
