import { miniappMessages as t } from '@lg/i18n';
import { DeskActionBar, LoadingState, PassiveControls } from '@lg/ui-tg';
import { Outlet } from '@tanstack/react-router';
import { MousePointerClick } from 'lucide-react';
import { Suspense, useState } from 'react';
import { chat, staff } from './role-bundles.js';

interface Split {
  list: string;
  List: () => React.JSX.Element;
  /** Shu prefiks bilan boshlanadigan ekranlar o'ng panelda ochiladi. */
  details: readonly string[];
  /** Telegram kabi butun balandlikdagi ekranlar (Xabarlar): chekkasiz, tanlanmaganda — o'z ko'rsatmasi. */
  Pick?: () => React.JSX.Element;
}

/** Keng ekranda ro'yxat + tafsilot (T-164): qaysi ro'yxat qaysi ekranlar bilan yonma-yon. */
export const SPLITS: readonly Split[] = [
  { list: '/staff/search', List: staff('StaffSearchPage'), details: ['/staff/student/'] },
  { list: '/staff/debtors', List: staff('StaffDebtorsPage'), details: ['/staff/student/'] },
  {
    list: '/staff/payments',
    List: staff('StaffPaymentsPage'),
    details: ['/staff/payments/', '/staff/student/'],
  },
  { list: '/staff/leads', List: staff('StaffLeadsPage'), details: ['/staff/leads/'] },
  { list: '/staff/approvals', List: staff('StaffApprovalsPage'), details: ['/staff/approvals/'] },
  { list: '/staff/groups', List: staff('StaffGroupsPage'), details: ['/staff/groups/'] },
  {
    list: '/staff/chat',
    List: chat('ChatThreadsPage'),
    details: ['/staff/chat/'],
    Pick: chat('ChatPickPage'),
  },
  { list: '/staff/people', List: staff('StaffPeoplePage'), details: ['/staff/people/'] },
  {
    list: '/staff/announcements',
    List: staff('StaffAnnouncementsPage'),
    details: ['/staff/announcements/'],
  },
];

const opens = (s: Split, path: string) => s.details.some((d) => path.startsWith(d));

/**
 * Joriy yo'l uchun split: ro'yxatning o'zi yoki uning tafsiloti. Tafsilotda chap panel — oxirgi
 * ochilgan mos ro'yxat (qarzdorlardan kelgan bo'lsa — qarzdorlar), aks holda birinchi mosi.
 */
export function resolveSplit(
  path: string,
  last: Split | null,
): { split: Split; detail: boolean } | null {
  const own = SPLITS.find((s) => s.list === path);
  if (own) return { split: own, detail: false };
  if (last && opens(last, path)) return { split: last, detail: true };
  const first = SPLITS.find((s) => opens(s, path));
  return first ? { split: first, detail: true } : null;
}

export function useSplit(path: string) {
  const [last, setLast] = useState<Split | null>(null);
  const r = resolveSplit(path, last);
  if (r && r.split !== last) setLast(r.split);
  return r;
}

function PickHint() {
  return (
    <div className="flex h-full items-center justify-center p-8">
      <div className="flex max-w-xs flex-col items-center gap-3 text-center">
        <span className="flex size-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
          <MousePointerClick className="size-7" aria-hidden />
        </span>
        <p className="text-sm text-text-muted">{t.split.pick}</p>
      </div>
    </div>
  );
}

/** Chapda ro'yxat (tafsilotda — Telegram tugmalari passiv), o'ngda tafsilot yoki ko'rsatma. */
export function SplitView({ split, detail }: { split: Split; detail: boolean }) {
  const { List, Pick } = split;
  // Xabarlar (Pick bor) — Telegram kabi: 360 px ro'yxat, o'ngda chekkasiz butun balandlikdagi suhbat.
  const full = Boolean(Pick);
  return (
    <div className={`flex min-h-[calc(100vh-3.5rem)] ${full ? 'lg-chat-split' : ''}`}>
      <section
        aria-label={t.split.list}
        className={`sticky top-14 flex h-[calc(100vh-3.5rem)] shrink-0 flex-col overflow-y-auto border-r border-border ${full ? 'w-[360px]' : 'w-[420px]'}`}
      >
        <div className={full ? 'h-full shrink-0' : 'shrink-0 grow px-2'}>
          <PassiveControls active={detail}>
            <Suspense fallback={<LoadingState />}>
              <List key={split.list} />
            </Suspense>
          </PassiveControls>
        </div>
        {!detail && <DeskActionBar />}
      </section>
      <div className={`min-w-0 flex-1 ${full ? 'h-[calc(100vh-3.5rem)]' : ''}`}>
        {detail ? (
          full ? (
            <div className="h-full">
              <Outlet />
            </div>
          ) : (
            <div className="flex min-h-full flex-col">
              <div className="mx-auto w-full max-w-3xl flex-1 px-4 py-3">
                <Outlet />
              </div>
              <DeskActionBar />
            </div>
          )
        ) : Pick ? (
          <Suspense fallback={<LoadingState />}>
            <Pick />
          </Suspense>
        ) : (
          <PickHint />
        )}
      </div>
    </div>
  );
}
