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
import { Outlet, useNavigate, useRouter, useRouterState } from '@tanstack/react-router';
import { useLessonQueueFlush } from './data/queue-flush.js';
import { DeskShell } from './desk/desk-shell.js';
import { ExpandBanner } from './desk/expand-banner.js';
import { useNavModel } from './nav-model.js';
import { ParentBar } from './parent-bar.js';
import { NotSavedBar } from './not-saved-bar.js';
import { MenuFrame, navTitle, PhoneDrawer, phoneNav, usePhoneDrawer } from './phone-nav.js';
import { SplitView, useSplit } from './split-view.js';
import { StaffViewBar } from './staff-view-bar.js';
import { useOnline } from './use-online.js';

/** Qaysi navigatsiya ko'rinadi: telefonda — tab ildizida pastki menyu; keng ekranda — yon panel. */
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
    showTabs: !wide && !typing && isRoot && tabs.length > 0,
    showSide: wide && side.some((g) => g.items.length > 0),
  };
}

/** Telegram «Orqaga»: yon panel ochiq bo'lsa — avval panelni yopadi (bosh sahifada ham). */
function useShellBack(path: string) {
  const router = useRouter();
  const navigate = useNavigate();
  const menu = usePhoneDrawer(path);
  const back = () =>
    router.history.canGoBack() ? router.history.back() : void navigate({ to: '/' });
  // Faqat bosh sahifada orqaga yo'l yo'q; qolgan hamma ekranda, tablarda ham bor.
  const onBack = menu.open ? menu.close : path === '/' ? null : back;
  useBackButton(onBack);
  return { menu, onBack };
}

const SAFE = {
  paddingTop: 'var(--lg-safe-top, 0px)',
  paddingLeft: 'var(--lg-safe-left, 0px)',
  paddingRight: 'var(--lg-safe-right, 0px)',
};

/**
 * Mini App qobig'i: offline chiziq, xavfsiz zona, Telegram BackButton (ichki ekranlarda),
 * menyudagi "Sozlamalar" (C-04), rolga qarab pastki tablar (faqat tab ildizlarida).
 * Kompyuterda (T-164, T-174) — pastki menyu o'rniga `DeskShell`: yon panel, qidiruv, yordamchi.
 */
export function AppLayout() {
  const online = useOnline();
  useLessonQueueFlush();
  const navigate = useNavigate();
  const h = useHaptic();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const wide = useWide();
  const { tabs, side, phoneSide, drawer } = phoneNav(useNavModel(), wide);
  const { showTabs, showSide } = shellFlags({
    path,
    tabs,
    side,
    wide,
    typing: useTyping(),
  });
  const split = useSplit(path);
  useDesktopFullscreen(useWebApp(), side.length > 1);
  // Tabdan tabga o'tish tarixni cho'zmaydi: istalgan tabdan «Orqaga» — «Bugun»ga (T-246).
  const go = (to: string) => {
    h.selection();
    void navigate({ to, replace: path !== '/' });
  };
  const { menu, onBack } = useShellBack(path);
  const navName = navTitle(path, phoneSide, tabs);
  useSettingsButton(path === '/settings' ? null : () => void navigate({ to: '/settings' }));

  return (
    <div className="min-h-screen" style={SAFE}>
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
        <div style={showTabs ? { paddingBottom: TAB_BAR_SPACE } : undefined}>
          <MenuFrame onMenu={drawer ? menu.show : undefined} fallbackTitle={navName}>
            <Outlet />
          </MenuFrame>
          {drawer && (
            <PhoneDrawer side={phoneSide} path={path} open={menu.open} onClose={menu.close} />
          )}
        </div>
      )}
      {showTabs && <TabBar items={tabs} active={path} onSelect={(item) => go(item.to)} />}
    </div>
  );
}

/** Deep link boshqa foydalanuvchi obyektiga yoki rolingizda yo'q ekranga (11-ux §4.9). */
export function ForbiddenPage() {
  const navigate = useNavigate();
  return <ForbiddenState onHome={() => void navigate({ to: '/', replace: true })} />;
}
