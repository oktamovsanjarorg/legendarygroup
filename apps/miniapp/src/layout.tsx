import {
  ForbiddenState,
  OfflineBanner,
  type SideNavGroup,
  TAB_BAR_SPACE,
  TabBar,
  type TabItem,
  useBackButton,
  useHaptic,
  useDesktopFullscreen,
  useSettingsButton,
  useTyping,
  useWebApp,
  useWide,
} from '@lg/ui-tg';
import type { CSSProperties } from 'react';
import { Outlet, useNavigate, useRouter, useRouterState } from '@tanstack/react-router';
import { useLessonQueueFlush } from './data/queue-flush.js';
import { DeskShell } from './desk/desk-shell.js';
import { ExpandBanner } from './desk/expand-banner.js';
import { useNavModel } from './nav-model.js';
import { ParentBar } from './parent-bar.js';
import { NotSavedBar } from './not-saved-bar.js';
import { MenuHint } from './menu-hint.js';
import { activeTab, hasMore } from './phone-nav.js';
import { closeTopSheet } from './sheet-back.js';
import { SplitView, useSplit } from './split-view.js';
import { StaffViewBar } from './staff-view-bar.js';
import { useMe } from './session/session.js';
import { useOnline } from './use-online.js';

/** Ochiq suhbat butun ekranda (Telegramdagidek): pastida yozish maydoni bor. */
const IN_CHAT = /^\/staff\/chat\/./;

/**
 * Qaysi navigatsiya ko'rinadi: keng ekranda — yon panel, telefonda — pastki menyu. «Yana»si bor rolda (xodim, ustoz) u ichki
 * sahifalarda ham turadi (T-545): istalgan joydan boshqa bo'limga o'tiladi.
 */
function shellFlags(o: {
  path: string;
  tabs: readonly TabItem[];
  side: readonly SideNavGroup[];
  wide: boolean;
  typing: boolean;
}) {
  const { path, tabs, side, wide, typing } = o;
  const isRoot = path === '/' || tabs.some((t) => t.to === path);
  return {
    // Klaviatura ochiq — menyu yashirinadi (aks holda klaviatura ustiga sakraydi, T-175).
    showTabs:
      !wide && !typing && tabs.length > 0 && (isRoot || (hasMore(tabs) && !IN_CHAT.test(path))),
    showSide: wide && side.some((g) => g.items.length > 0),
  };
}

/** Telegram «Orqaga»: bosh sahifadan boshqa hamma ekranda, tablarda ham bor. */
function useShellBack(path: string) {
  const router = useRouter();
  const navigate = useNavigate();
  const back = () => {
    if (closeTopSheet()) return;
    if (router.history.canGoBack()) router.history.back();
    else void navigate({ to: '/' });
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

/** Panel hech narsani yopmaydi: sahifa ostida shuncha joy qoladi. */
const TAB_SPACE = {
  '--lg-tab-space': TAB_BAR_SPACE,
  paddingBottom: 'var(--lg-tab-space)',
} as CSSProperties;

/**
 * Mini App qobig'i: offline chiziq, xavfsiz zona, Telegram BackButton (ichki ekranlarda),
 * menyudagi "Sozlamalar" (C-04), rolga qarab pastki menyu.
 * Kompyuterda (T-164, T-174) — pastki menyu o'rniga `DeskShell`: yon panel, qidiruv, yordamchi.
 */
export function AppLayout() {
  const online = useOnline();
  useLessonQueueFlush();
  const navigate = useNavigate();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const wide = useWide();
  const me = useMe();
  const { tabs, side } = useNavModel();
  const { showTabs, showSide } = shellFlags({
    path,
    tabs,
    side,
    wide,
    typing: useTyping(),
  });
  const split = useSplit(path);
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
        <DeskShell path={path} side={side} onBack={onBack}>
          {split ? (
            <SplitView split={split.split} detail={split.detail} />
          ) : (
            <div className="mx-auto w-full max-w-5xl px-4 py-3">
              <Outlet />
            </div>
          )}
        </DeskShell>
      ) : (
        <div style={showTabs ? TAB_SPACE : undefined}>
          {showTabs && path === '/' && hasMore(tabs) && (
            <MenuHint kind={me.activeRole === 'teacher' ? 'teacher' : 'staff'} />
          )}
          <Outlet />
        </div>
      )}
      {showTabs && <TabBar items={tabs} active={activeTab(tabs, path)} onSelect={go} />}
    </div>
  );
}

/** Deep link boshqa foydalanuvchi obyektiga yoki rolingizda yo'q ekranga (11-ux §4.9). */
export function ForbiddenPage() {
  const navigate = useNavigate();
  return <ForbiddenState onHome={() => void navigate({ to: '/', replace: true })} />;
}
