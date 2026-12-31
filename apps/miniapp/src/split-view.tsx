import { miniappMessages as t } from '@lg/i18n';
import { DeskActionBar, LoadingState, PassiveControls } from '@lg/ui-tg';
import { Outlet } from '@tanstack/react-router';
import { MousePointerClick } from 'lucide-react';
import type { RoleCode } from '@lg/contracts';
import { Suspense, useEffect, useRef, useState } from 'react';
import { NarrowList } from './desk/pane.js';
import { chat, family, staff, teacher } from './role-bundles.js';

interface Split {
  list: string;
  List: () => React.JSX.Element;
  /** Shu prefiks bilan boshlanadigan (yoki mos keladigan) ekranlar o'ng panelda ochiladi. */
  details: readonly (string | RegExp)[];
  /** Boshqa roʻyxatlarda ham bor ekranlar: faqat shu roʻyxatdan kelinganda oʻngda ochiladi. */
  shared?: readonly RegExp[];
  /** Faqat shu rollarda; yoʻq — hammada (oʻquvchining `/tests`i — boshqa sahifa). */
  roles?: readonly RoleCode[];
  /** Hech narsa tanlanmaganda roʻyxat butun kenglikda: oʻng tomon boʻsh turmaydi. */
  wide?: boolean;
  /** Tafsilot roʻyxatsiz, butun enda ochiladi; shu yoʻlga mosi — keng sahifa, qolgani — shakl eni. */
  solo?: RegExp;
  /** Tafsilotga bitta ustun yetadi — roʻyxatga koʻproq joy. */
  roomy?: boolean;
  /** Telegram kabi butun balandlikdagi ekranlar (Xabarlar): chekkasiz, tanlanmaganda — o'z ko'rsatmasi. */
  Pick?: () => React.JSX.Element;
}

/** Keng ekranda ro'yxat + tafsilot (T-164): qaysi ro'yxat qaysi ekranlar bilan yonma-yon. */
export const SPLITS: readonly Split[] = [
  {
    list: '/staff/search',
    List: staff('StaffSearchPage'),
    details: ['/staff/student/'],
    wide: true,
  },
  {
    list: '/staff/debtors',
    List: staff('StaffDebtorsPage'),
    details: ['/staff/student/'],
    wide: true,
  },
  {
    list: '/staff/payments',
    List: staff('StaffPaymentsPage'),
    details: ['/staff/payments/', '/staff/student/'],
    wide: true,
  },
  {
    list: '/staff/reports',
    List: staff('StaffReportsPage'),
    details: ['/staff/reports/', '/staff/forecasts'],
    wide: true,
    solo: /^\/staff\/(reports\/[^/]+|forecasts)$/,
  },
  {
    list: '/staff/leads',
    List: staff('StaffLeadsPage'),
    details: ['/staff/leads/'],
    wide: true,
  },
  { list: '/staff/approvals', List: staff('StaffApprovalsPage'), details: ['/staff/approvals/'] },
  {
    list: '/staff/groups',
    List: staff('StaffGroupsPage'),
    details: ['/staff/groups/'],
    wide: true,
    solo: /^\/staff\/groups\/(?!new$)[^/]+$/,
  },
  {
    list: '/staff/calendar',
    List: staff('StaffCalendarPage'),
    // Davomat — butun kenglikda; dars sahifasi va shakllari — jadval yonida.
    details: ['/staff/calendar/new', /^\/staff\/lessons\/[^/]+(\/(cancel|move|makeup|replace))?$/],
    // Hech narsa tanlanmaganda — butun haftalik jadval.
    wide: true,
    roomy: true,
  },
  {
    list: '/staff/chat',
    List: chat('ChatThreadsPage'),
    details: ['/staff/chat/'],
    Pick: chat('ChatPickPage'),
  },
  {
    list: '/staff/people',
    List: staff('StaffPeoplePage'),
    details: ['/staff/people/'],
    wide: true,
  },
  {
    list: '/staff/announcements',
    List: staff('StaffAnnouncementsPage'),
    details: ['/staff/announcements/'],
    wide: true,
  },
  {
    list: '/tests',
    List: teacher('TeacherTestsHomePage'),
    details: [/^\/tests\/(?!new$)[^/]+/],
    shared: [
      /^\/results\/test\//,
      /^\/staff\/groups\/[^/]+\/tests\/(?!new$)/,
      /^\/group\/[^/]+\/tests\/[^/]+\/import$/,
    ],
    roles: ['director', 'admin', 'teacher'],
    wide: true,
  },
  {
    list: '/groups',
    List: teacher('TeacherStudentsPage'),
    details: [/^\/group\/[^/]+\/student\//],
    roles: ['teacher'],
    wide: true,
  },
  {
    list: '/attendance',
    List: teacher('TeacherAttendancePage'),
    details: ['/lesson/'],
    roles: ['teacher'],
    wide: true,
    roomy: true,
  },
  // Ota-ona: toʻlovlar va bosilganining cheki yonma-yon (T-564).
  {
    list: '/payments',
    List: family('GuardianPaymentsPage'),
    details: ['/receipt/'],
    roles: ['guardian'],
    wide: true,
  },
];

const hit = (d: string | RegExp, path: string) =>
  typeof d === 'string' ? path.startsWith(d) : d.test(path);
const opens = (s: Split, path: string) => s.details.some((d) => hit(d, path));
const keeps = (s: Split, path: string) =>
  opens(s, path) || (s.shared ?? []).some((d) => hit(d, path));

/**
 * Joriy yo'l uchun split: ro'yxatning o'zi yoki uning tafsiloti. Tafsilotda chap panel — oxirgi
 * ochilgan mos ro'yxat (qarzdorlardan kelgan bo'lsa — qarzdorlar), aks holda birinchi mosi.
 */
export function resolveSplit(
  path: string,
  last: Split | null,
  splits: readonly Split[] = SPLITS,
): { split: Split; detail: boolean } | null {
  const own = splits.find((s) => s.list === path);
  if (own) return { split: own, detail: false };
  if (last && keeps(last, path)) return { split: last, detail: true };
  const first = splits.find((s) => opens(s, path));
  return first ? { split: first, detail: true } : null;
}

/**
 * Yon menyuda belgilanadigan yoʻl — kelgan roʻyxatniki: «Testlar»dan ochilgan qogʻoz test «Guruhlar»
 * emas, «Testlar»; qarzdorlardan ochilgan karta — «Qarzdorlar». Roʻyxatning ichki yoʻli qaytadi:
 * boʻlim belgilanadi, bosilsa esa tafsilotdan roʻyxatga qaytaradi.
 */
export const sidePath = (path: string, r: ReturnType<typeof resolveSplit>) =>
  r?.detail && SPLITS.find((s) => opens(s, path)) !== r.split ? `${r.split.list}/detail` : path;

export function useSplit(path: string, role: RoleCode) {
  const [last, setLast] = useState<Split | null>(null);
  const splits = SPLITS.filter((s) => !s.roles || s.roles.includes(role));
  const r = resolveSplit(path, last && splits.includes(last) ? last : null, splits);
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

const Unpicked = ({ Pick }: Pick<Split, 'Pick'>) =>
  Pick ? (
    <Suspense fallback={<LoadingState />}>
      <Pick />
    </Suspense>
  ) : (
    <PickHint />
  );

const Detail = ({ full }: { full: boolean }) =>
  full ? (
    <div className="h-full">
      <Outlet />
    </div>
  ) : (
    <div className="flex min-h-full flex-col">
      <div className="w-full max-w-3xl px-4 py-3">
        <Outlet />
      </div>
      <DeskActionBar />
    </div>
  );

/** Roʻyxat torayib chapga oʻtganda (yoki tafsilot almashganda) tanlangan qator koʻrinib tursin. */
function useShowSelected(path: string | null) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const box = ref.current;
    const row = box?.querySelector('li [aria-current=true]');
    if (!path || !box || !row) return;
    const [a, b] = [box.getBoundingClientRect(), row.getBoundingClientRect()];
    if (b.top < a.top || b.bottom > a.bottom)
      box.scrollTop += b.top - a.top - (a.height - b.height) / 2;
  }, [path]);
  return ref;
}

/** Kompyuterda sahifa eni: hamma joyda chapdan boshlanadi, eng ko'pi 1440 px. */
export const PAGE_WIDTH = 'w-full max-w-[1440px] px-4 py-3';

const PANE = 'sticky top-14 h-[calc(100vh-3.5rem)] shrink-0 overflow-y-auto border-r border-border';
/** Roʻyxat kengligi ekranga qarab: 1024 px da tafsilotga ham joy qoladi. */
const LIST = 'w-[340px] xl:w-[360px] min-[1400px]:w-[400px]';
const ROOMY = 'w-[380px] xl:w-[420px]';
/** Yordamchi paneli ochiq va joy tor — tafsilot yolgʻiz qoladi, roʻyxatga «Orqaga» qaytaradi. */
const YIELD = 'group-data-[panel]/desk:max-2xl:hidden';

function listLook(split: Split, detail: boolean) {
  if (split.Pick) return { box: `${PANE} w-[360px]`, body: 'h-full shrink-0' };
  if (split.wide && !detail) return { box: 'min-w-0 flex-1', body: PAGE_WIDTH };
  return {
    box: `${PANE} ${split.roomy ? ROOMY : LIST} ${detail ? YIELD : ''} ${detail && split.roomy ? 'max-[1023px]:hidden' : ''}`,
    body: 'shrink-0 grow px-2',
  };
}

/** Tafsilot yolgʻiz: roʻyxatga «Orqaga» yoki yon menyu qaytaradi. */
const Solo = ({ broad }: { broad: boolean }) => (
  <div className="flex min-h-[calc(100vh-3.5rem)] flex-col">
    <div className={PAGE_WIDTH}>
      <div className={broad ? undefined : 'max-w-3xl'}>
        <Outlet />
      </div>
    </div>
    <DeskActionBar />
  </div>
);

/** Chapda ro'yxat (tafsilotda — Telegram tugmalari passiv), o'ngda tafsilot yoki ko'rsatma. */
export function SplitView(p: { split: Split; detail: boolean; path: string }) {
  const { split, detail } = p;
  const list = useShowSelected(detail ? p.path : null);
  if (detail && split.solo) return <Solo broad={split.solo.test(p.path)} />;
  const { List, Pick } = split;
  // Xabarlar (Pick bor) — Telegram kabi: 360 px ro'yxat, o'ngda chekkasiz butun balandlikdagi suhbat.
  const full = Boolean(Pick);
  const look = listLook(split, detail);
  return (
    <div className={`flex min-h-[calc(100vh-3.5rem)] ${full ? 'lg-chat-split' : ''}`}>
      <section ref={list} aria-label={t.split.list} className={`flex flex-col ${look.box}`}>
        <div className={look.body}>
          <PassiveControls active={detail}>
            <NarrowList.Provider value={detail}>
              <Suspense fallback={<LoadingState />}>
                <List key={split.list} />
              </Suspense>
            </NarrowList.Provider>
          </PassiveControls>
        </div>
        {!detail && <DeskActionBar />}
      </section>
      {(detail || !split.wide) && (
        <div className={`min-w-0 flex-1 ${full ? 'h-[calc(100vh-3.5rem)]' : ''}`}>
          {detail ? <Detail full={full} /> : <Unpicked Pick={Pick} />}
        </div>
      )}
    </div>
  );
}
