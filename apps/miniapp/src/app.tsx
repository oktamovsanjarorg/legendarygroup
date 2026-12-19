import type { RoleCode } from '@lg/contracts';
import { type Clock, systemClock } from './data/clock.js';
import { TelegramProvider, type WebApp } from '@lg/ui-tg';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider } from '@tanstack/react-router';
import { useCallback, useMemo, useState } from 'react';
import { createApi, createViewApi } from './api.js';
import { DepsProvider } from './data/deps.js';
import { prefetchStudentHome } from './data/student-panel.js';
import {
  type DeepLink,
  deepLinkPath,
  parseStartParam,
  roleForLink,
  startParamOf,
} from './deep-link.js';
import { SessionGate } from './pages/gate.js';
import { preloadHome, warmUp } from './role-bundles.js';
import { createAppRouter } from './router.js';
import { cloudRoleStore } from './session/role-store.js';
import { SessionProvider, useSession } from './session/session.js';
import { ParentGate } from './session/parent-gate.js';
import { loadViewSession, ViewSessionProvider } from './session/staff-view.js';
import { miniappMessages as t } from '@lg/i18n';
import { useSplashUntilSettled } from './splash.js';

/** Deep link → boshlang'ich yo'l; foydalanuvchida link roli yo'q — "Ruxsat yo'q". */
function initialPath(link: DeepLink | null, roles: readonly RoleCode[], active: RoleCode): string {
  if (!link) return '/';
  if (!link.roles.includes(active) && roleForLink(link, roles, active) === null)
    return '/forbidden';
  return deepLinkPath(link) ?? '/';
}

function Routes() {
  const { state, link } = useSession();
  const me = state.status === 'ready' ? state.me : null;
  // Router sessiya boshida bir marta; rol almashsa — o'sha router, bosh sahifaga o'tiladi.
  const [router] = useState(() =>
    createAppRouter(me ? initialPath(link, me.roles, me.activeRole) : '/'),
  );
  const role = me?.activeRole;
  const onDone = useCallback(() => role && warmUp(role), [role]);
  useSplashUntilSettled(router, onDone);
  return <RouterProvider router={router} />;
}

function ViewRoutes() {
  return (
    <ParentGate>
      <Routes />
    </ParentGate>
  );
}

/** `clock` — testda muzlatiladi (CLAUDE.md: biznes mantiqda `new Date()` yo'q). */
export function App({ webApp, clock }: { webApp: WebApp; clock?: Clock }) {
  const deps = useMemo(() => {
    const roleRef: { current: RoleCode | undefined } = { current: undefined };
    const appClock = clock ?? systemClock;
    // Ko'rish rejimi (ega/admin): saqlangan token bilan — o'quvchi/ota-ona sifatida, faqat o'qish.
    const view = loadViewSession(appClock.nowMs());
    const base = {
      roleRef,
      view,
      clock: appClock,
      api: view
        ? createViewApi(view.accessToken, t.staffView.readOnly)
        : createApi(webApp.initData, () => roleRef.current),
      store: cloudRoleStore(webApp),
      link: parseStartParam(
        startParamOf(webApp.initDataUnsafe.start_param, globalThis.location?.search ?? ''),
      ),
      queryClient: new QueryClient({
        defaultOptions: { queries: { retry: 1, staleTime: 30_000 } },
      }),
    };
    const prefetch = (role: RoleCode) => {
      if (role === 'student')
        void prefetchStudentHome(base.queryClient, base.api, base.clock.today()).catch(
          () => undefined,
        );
    };
    return { ...base, prefetch };
  }, [webApp, clock]);
  return (
    <TelegramProvider webApp={webApp}>
      <QueryClientProvider client={deps.queryClient}>
        <SessionProvider
          api={deps.api}
          initData={webApp.initData}
          store={deps.store}
          link={deps.link}
          roleRef={deps.roleRef}
          prepare={preloadHome}
          prefetch={deps.prefetch}
          view={deps.view}
        >
          <DepsProvider api={deps.api} clock={deps.clock}>
            <ViewSessionProvider value={deps.view}>
              <SessionGate>
                <ViewRoutes />
              </SessionGate>
            </ViewSessionProvider>
          </DepsProvider>
        </SessionProvider>
      </QueryClientProvider>
    </TelegramProvider>
  );
}
