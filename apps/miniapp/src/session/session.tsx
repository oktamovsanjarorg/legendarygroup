import type { MeResult, RoleCode, TelegramAuthResult } from '@lg/contracts';
import { errorMessages } from '@lg/i18n';
import { type ApiClient, ApiError } from '@lg/ui-core';
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { DeepLink } from '../deep-link.js';
import type { RoleStore } from './role-store.js';
import { signIn } from './sign-in.js';
import { useStaffView } from './staff-view.js';

export type SessionState =
  | { status: 'loading' }
  | { status: 'choose_role'; roles: RoleCode[] }
  | { status: 'not_linked' }
  | { status: 'error'; error: unknown }
  | { status: 'ready'; me: MeResult };

interface SessionValue {
  state: SessionState;
  /** Kirishdagi deep link (bo'lsa). */
  link: DeepLink | null;
  permissions: ReadonlySet<string>;
  /** C-02 / C-04: rolni tanlash yoki almashtirish (eslab qolinadi). */
  selectRole: (role: RoleCode) => Promise<void>;
  retry: () => void;
  /**
   * C-03: raqam ulashilgach — yuklanish ekranisiz qayta kirish. Bog'langan bo'lsa `true`
   * (holat `ready`/`choose_role`ga o'tadi), hali bog'lanmagan — `false`.
   */
  relink: () => Promise<boolean>;
}

const SessionContext = createContext<SessionValue | null>(null);

interface ProviderProps {
  api: ApiClient;
  initData: string;
  store: RoleStore;
  link: DeepLink | null;
  /** API klient eskirgan tokenni yangilashda shu rolni oladi. */
  roleRef: { current: RoleCode | undefined };
  /** Rol ma'lum bo'lishi bilan bosh sahifa kodi yuklanadi (T-242); `ready` shuni kutadi. */
  prepare?: (role: RoleCode) => Promise<void>;
  /** Token olingan zahoti — bosh sahifa maʼlumoti `/auth/me` bilan parallel (kutilmaydi). */
  prefetch?: (role: RoleCode) => void;
  children: ReactNode;
}

/** C-03 jim qayta kirish: bog'lanmagan — `false`, boshqa xato — `fail`. */
async function relinkWith(
  run: () => Promise<TelegramAuthResult>,
  apply: (r: TelegramAuthResult) => Promise<void>,
  fail: (e: unknown) => void,
): Promise<boolean> {
  try {
    await apply(await run());
    return true;
  } catch (e) {
    if (!(e instanceof ApiError && e.code === 'TELEGRAM_NOT_LINKED')) fail(e);
    return false;
  }
}

/** `POST /auth/telegram`; rol oldindan ma'lum bo'lsa, bosh sahifa kodi so'rov bilan parallel ketadi. */
function useExchange(api: ApiClient, initData: string, prepare: (r: RoleCode) => Promise<void>) {
  return useCallback(
    (role: RoleCode | undefined) => {
      if (role) void prepare(role);
      return api.request<TelegramAuthResult>('/auth/telegram', {
        method: 'POST',
        body: { initData, role },
        retry: false,
      });
    },
    [api, initData, prepare],
  );
}

const nothing = async () => undefined;

export function SessionProvider(props: ProviderProps) {
  const { api, initData, store, link, roleRef, children, prepare = nothing, prefetch } = props;
  const [state, setState] = useState<SessionState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const linkRef = useRef(link);

  const exchange = useExchange(api, initData, prepare);

  const apply = useCallback(
    async (r: TelegramAuthResult) => {
      if (r.next === 'choose_role') return setState({ status: 'choose_role', roles: r.roles });
      roleRef.current = r.user.activeRole;
      api.setToken(r.accessToken);
      prefetch?.(r.user.activeRole);
      const [me] = await Promise.all([
        api.request<MeResult>('/auth/me'),
        prepare(r.user.activeRole),
      ]);
      setState({ status: 'ready', me });
    },
    [api, roleRef, prepare, prefetch],
  );

  const fail = useCallback((e: unknown) => {
    if (e instanceof ApiError && e.code === 'TELEGRAM_NOT_LINKED')
      setState({ status: 'not_linked' });
    else setState({ status: 'error', error: e });
  }, []);

  useEffect(() => {
    api.onSessionEnd = () =>
      setState({
        status: 'error',
        error: new ApiError(401, 'INVALID_INIT_DATA', errorMessages.INVALID_INIT_DATA),
      });
    setState({ status: 'loading' });
    // Eskirgan urinish natijasi (StrictMode, "Qayta urinish") holatni bosib ketmasin.
    let live = true;
    signIn(exchange, store, linkRef.current)
      .then((r) => (live ? apply(r) : undefined))
      .catch((e: unknown) => live && fail(e));
    return () => {
      live = false;
    };
  }, [api, exchange, store, apply, fail, attempt]);

  const value = useMemo<SessionValue>(
    () => ({
      state,
      link,
      permissions: new Set(state.status === 'ready' ? state.me.permissions : []),
      selectRole: async (role) => {
        const r = await exchange(role);
        await store.set(role);
        await apply(r);
      },
      retry: () => setAttempt((n) => n + 1),
      relink: () => relinkWith(() => signIn(exchange, store, linkRef.current), apply, fail),
    }),
    [state, link, exchange, store, apply, fail],
  );
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionValue {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error("useSession: SessionProvider yo'q");
  return ctx;
}

/** Haqiqiy foydalanuvchi va rol — ko'rish rejimidan qat'i nazar (rejim paneli, tanlash). */
export function useRealMe(): MeResult {
  const { state } = useSession();
  if (state.status !== 'ready') throw new Error('useMe: sessiya tayyor emas');
  return state.me;
}

/**
 * Faqat `ready` holatda ishlatiladigan ekranlar uchun. Xodim o'quvchi/ota-ona panelini ko'rish
 * rejimida bo'lsa — `activeRole` o'sha panel roli (ekranlar, tablar, bosh sahifa shunga qarab).
 */
export function useMe(): MeResult {
  const me = useRealMe();
  const view = useStaffView().current?.view;
  return useMemo(() => (view ? { ...me, activeRole: view } : me), [me, view]);
}
