import { miniappMessages as t } from '@lg/i18n';
import { MenuButton, NavDrawer, type SideNavGroup, type TabItem } from '@lg/ui-tg';
import { useNavigate } from '@tanstack/react-router';
import {
  type ReactNode,
  type RefObject,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { Brand } from './desk/desk-parts.js';

/** Pastki «Menyu» tabi — telefonda yon panelga almashgan (yoʻli `/staff/more` ochiq qoladi). */
export const MENU_PATH = '/staff/more';

/** Telefonda yon panel bormi: xodim (bir nechta boʻlim guruhi) va keng ekran emas. */
export const hasPhoneDrawer = (wide: boolean, side: readonly SideNavGroup[]): boolean =>
  !wide && side.length > 1;

/** Yon panel bo'lsa, pastki tablardan «Menyu» olinadi (egasi, 2026-12-14). */
export const phoneTabs = (tabs: readonly TabItem[], drawer: boolean): readonly TabItem[] =>
  drawer ? tabs.filter((x) => x.to !== MENU_PATH) : tabs;

/** Qobiq uchun: telefonda yon panel bo'lsa — «Menyu» tabisiz tablar. */
export function phoneNav(
  nav: {
    tabs: readonly TabItem[];
    side: readonly SideNavGroup[];
    phoneSide?: readonly SideNavGroup[];
  },
  wide: boolean,
): {
  tabs: readonly TabItem[];
  side: readonly SideNavGroup[];
  phoneSide: readonly SideNavGroup[];
  drawer: boolean;
} {
  const drawer = hasPhoneDrawer(wide, nav.side);
  const phoneSide = nav.phoneSide ?? nav.side;
  return { tabs: phoneTabs(nav.tabs, drawer), side: nav.side, phoneSide, drawer };
}

/** Yon panel holati: boshqa ekranga o'tilsa (Telegram «Orqaga» ham) — yopiladi. */
export function usePhoneDrawer(path: string) {
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path]);
  return { open, show: () => setOpen(true), close: () => setOpen(false) };
}

/**
 * Sahifa sarlavhasi: kontentdagi birinchi `h1` matni yuqori panelga chiqadi, asl `h1` esa faqat
 * ekran o'quvchisi uchun qoladi (`data-menu-title` → sr-only) — sarlavha ikki marta ko'rinmaydi.
 */
function usePageTitle(body: RefObject<HTMLDivElement | null>, on: boolean): string {
  const [title, setTitle] = useState('');
  useLayoutEffect(() => {
    const el = body.current;
    if (!on || !el) return;
    const read = () => {
      // Ko'rinmas (sr-only) sarlavha — masalan, bosh sahifadagi salomlashish — hisobga olinmaydi.
      const h1 = [...el.querySelectorAll('h1')].find((h) => !h.closest('.sr-only')) ?? null;
      if (h1 && !h1.hasAttribute('data-menu-title')) h1.setAttribute('data-menu-title', '');
      setTitle(h1?.textContent?.trim() ?? '');
    };
    read();
    const mo = new MutationObserver(read);
    mo.observe(el, { childList: true, subtree: true, characterData: true });
    return () => mo.disconnect();
  }, [body, on]);
  return title;
}

/**
 * Telefonda yuqori panel (Sanjar, 2026-12-15 07:34Z: ☰ «joyini topolmay» qolgan edi): o'z
 * balandligi bor, yopishqoq qator — [☰] [sahifa sarlavhasi]. Xabar, banner, tablar — hammasi
 * shu panel ostidan boshlanadi, ☰ hech narsaning ustiga chiqmaydi. `onMenu` yo'q — o'zgarishsiz.
 */
export function MenuFrame(p: {
  onMenu?: (() => void) | undefined;
  /** Sahifada `h1` bo'lmasa — menyudagi nomi (masalan, «Xabarlar»). */
  fallbackTitle?: string | undefined;
  children: ReactNode;
}) {
  const body = useRef<HTMLDivElement>(null);
  const title = usePageTitle(body, Boolean(p.onMenu)) || (p.fallbackTitle ?? '');
  if (!p.onMenu) return <>{p.children}</>;
  return (
    <>
      <div
        className="sticky z-30 flex h-12 items-center gap-1 border-b border-border/60 bg-surface/95 pl-1 pr-4 backdrop-blur"
        style={{ top: 'var(--lg-safe-top, 0px)' }}
      >
        <MenuButton label={t.stabs.menu} onClick={p.onMenu} />
        <p aria-hidden className="min-w-0 truncate text-lg font-semibold text-text">
          {title}
        </p>
      </div>
      <div ref={body} className="[&_h1[data-menu-title]]:sr-only">
        {p.children}
      </div>
    </>
  );
}

/** Joriy yo'lning menyudagi nomi (yon panel yoki pastki tab). */
export const navTitle = (
  path: string,
  side: readonly SideNavGroup[],
  tabs: readonly TabItem[],
): string | undefined =>
  side.flatMap((g) => g.items).find((i) => i.to === path)?.label ??
  tabs.find((x) => x.to === path)?.label;

/** Telefondagi yon panel: band tanlansa — o'sha ekran, panel yopiladi. */
export function PhoneDrawer(p: {
  side: readonly SideNavGroup[];
  path: string;
  open: boolean;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  // Panel ochiq — orqadagi sahifa aylanmaydi (aks holda barmoq ostida ikkalasi suriladi).
  useEffect(() => {
    if (!p.open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [p.open]);
  return (
    <NavDrawer
      open={p.open}
      onClose={p.onClose}
      groups={p.side}
      active={p.path}
      brand={<Brand />}
      closeLabel={t.desk.close}
      onSelect={(i) => void navigate({ to: i.to })}
    />
  );
}
