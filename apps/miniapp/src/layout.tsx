import {
  DeskActionBar,
  ForbiddenState,
  OfflineBanner,
  type TabItem,
  closeTopSheet,
  useBackButton,
  useHaptic,
  useDesktopFullscreen,
  useSettingsButton,
  useWebApp,
  useWide,
} from '@lg/ui-tg';
import { Outlet, useNavigate, useRouter, useRouterState } from '@tanstack/react-router';
import { useLessonQueueFlush } from './data/queue-flush.js';
import { BottomNav, bottomSpace, useBottomNav } from './bottom-nav.js';
import { DeskShell } from './desk/desk-shell.js';
import { ExpandBanner } from './desk/expand-banner.js';
import { useLeaveGuard } from './leave-guard.js';
import { useNavModel } from './nav-model.js';
import { PagePull } from './page-pull.js';
import { ParentBar } from './parent-bar.js';
import { NotSavedBar } from './not-saved-bar.js';
import { MenuHint } from './menu-hint.js';
import { hasMore } from './phone-nav.js';
import { PAGE_WIDTH, sidePath, SplitView, useSplit } from './split-view.js';
import { StaffViewBar } from './staff-view-bar.js';
import { useMe } from './session/session.js';
import { useOnline } from './use-online.js';

/** Telegram «Orqaga»: bosh sahifadan boshqa hamma ekranda, tablarda ham bor. */
function useShellBack(path: string) {
  const router = useRouter();
  const navigate = useNavigate();
  const back = () => {
    if (closeTopSheet()) return;
    // Saqlagandan keyin forma oʻrnida kartochkaning oʻzi turadi: bir manzil ketma-ket — bitta qadam.
    const here = router.history.location.href;
    while (router.history.canGoBack()) {
      router.history.back();
      if (router.history.location.href !== here) return;
    }
    void navigate({ to: '/' });
  };
  const onBack = path === '/' ? null : back;
  useBackButton(onBack);
  return onBack;
}

/** Tab bosilganda: tabdan tabga o'tish tarixni cho'zmaydi — «Orqaga» «Bugun»ga olib boradi (T-246). */
function useTabGo(path: string, tabs: readonly TabItem[]) {
  const navigate = useNavigate();
  const h = useHaptic();
  return ({ to }: TabItem) => {
    if (to === path) return window.scrollTo({ top: 0, behavior: 'smooth' });
    h.selection();
    void navigate({ to, replace: path !== '/' && tabs.some((x) => x.to === path) });
  };
}

const SAFE = {
  paddingTop: 'var(--lg-safe-top, 0px)',
  paddingLeft: 'var(--lg-safe-left, 0px)',
  paddingRight: 'var(--lg-safe-right, 0px)',
};

/**
 * Mini App qobig'i: offline chiziq, xavfsiz zona, Telegram BackButton (ichki ekranlarda),
 * menyudagi "Sozlamalar" (C-04), rolga qarab pastki menyu yoki «Asosiy» + sahifaning tugmasi (T-565).
 * Kompyuterda (T-164, T-174) — pastki menyu o'rniga `DeskShell`: yon panel, qidiruv, yordamchi.
 */
export function AppLayout() {
  const online = useOnline();
  useLessonQueueFlush();
  const navigate = useNavigate();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const wide = useWide();
  const me = useMe();
  const { tabs, side, hidden } = useNavModel();
  const showSide = wide && side.some((g) => g.items.length > 0);
  const bottom = useBottomNav(path, tabs, showSide);
  const { leave, sheet } = useLeaveGuard();
  const split = useSplit(path, me.activeRole);
  useDesktopFullscreen(useWebApp(), side.length > 1);
  const go = useTabGo(path, tabs);
  const onBack = useShellBack(path);
  useSettingsButton(path === '/settings' ? null : () => void navigate({ to: '/settings' }));

  return (
    <div className="min-h-screen" style={SAFE} data-app-shell>
      {!online && <OfflineBanner />}
      <NotSavedBar />
      <StaffViewBar />
      <ParentBar />
      <ExpandBanner on={!wide && side.length > 1} />
      {showSide ? (
        <DeskShell path={sidePath(path, split)} side={side} hidden={hidden} onBack={onBack}>
          {split ? (
            <SplitView {...split} path={path} />
          ) : (
            <div className="flex min-h-[calc(100vh-3.5rem)] flex-col">
              <div className={PAGE_WIDTH}>
                <Outlet />
              </div>
              <DeskActionBar />
            </div>
          )}
        </DeskShell>
      ) : (
        <div style={bottomSpace(bottom)}>
          <PagePull path={path}>
            {bottom.mode === 'menu' && path === '/' && hasMore(tabs) && (
              <MenuHint kind={me.activeRole === 'teacher' ? 'teacher' : 'staff'} />
            )}
            <Outlet />
          </PagePull>
        </div>
      )}
      <BottomNav
        {...bottom}
        path={path}
        tabs={tabs}
        onTab={(tab) => (tab.to === path ? go(tab) : leave(() => go(tab)))}
        onHome={() => leave(() => void navigate({ to: '/' }))}
      />
      {sheet}
    </div>
  );
}

/** Deep link boshqa foydalanuvchi obyektiga yoki rolingizda yo'q ekranga (11-ux §4.9). */
export function ForbiddenPage() {
  const navigate = useNavigate();
  return <ForbiddenState onHome={() => void navigate({ to: '/', replace: true })} />;
}
