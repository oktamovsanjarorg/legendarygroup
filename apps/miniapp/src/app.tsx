import type { RoleCode } from '@lg/contracts';
import { type Clock, systemClock } from './data/clock.js';
import { TelegramProvider, type WebApp } from '@lg/ui-tg';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider } from '@tanstack/react-router';
import { useCallback, useMemo, useState } from 'react';
import { createApi } from './api.js';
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
import { SessionProvider, useRealMe, useSession } from './session/session.js';
import { ParentGate } from './session/parent-gate.js';
import { StaffViewProvider } from './session/staff-view.js';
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

/** Xodimning o'quvchi/ota-ona panelini ko'rish rejimi — haqiqiy rol bo'yicha. */
function ViewRoutes() {
  return (
    <StaffViewProvider role={useRealMe().activeRole}>
      <ParentGate>
        <Routes />
      </ParentGate>
    </StaffViewProvider>
  );
}

/** `clock` — testda muzlatiladi (CLAUDE.md: biznes mantiqda `new Date()` yo'q). */
export function App({ webApp, clock }: { webApp: WebApp; clock?: Clock }) {
  const deps = useMemo(() => {
    const roleRef: { current: RoleCode | undefined } = { current: undefined };
    const base = {
      roleRef,
      clock: clock ?? systemClock,
      api: createApi(webApp.initData, () => roleRef.current),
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
        >
          <DepsProvider api={deps.api} clock={deps.clock}>
            <SessionGate>
              <ViewRoutes />
            </SessionGate>
          </DepsProvider>
        </SessionProvider>
      </QueryClientProvider>
    </TelegramProvider>
  );
}
