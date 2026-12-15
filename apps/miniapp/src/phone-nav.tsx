import { miniappMessages as t } from '@lg/i18n';
import { MenuButton, NavDrawer, type SideNavGroup, type TabItem } from '@lg/ui-tg';
import { useNavigate } from '@tanstack/react-router';
import { type ReactNode, useEffect, useState } from 'react';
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
 * «☰» — sahifa sarlavhasi qatorida, chapda (egasi, 2026-12-15: alohida qator joy yeydi) va har
 * ekranda, ichki sahifalarda ham (aks holda panel «yo'qolib qoladi»). `onMenu` yo'q — o'zgarishsiz.
 */
export function MenuFrame(p: { onMenu?: (() => void) | undefined; children: ReactNode }) {
  if (!p.onMenu) return <>{p.children}</>;
  return (
    <div className="relative [&_h1]:pl-11">
      <div className="absolute top-1.5 left-1 z-30">
        <MenuButton label={t.stabs.menu} onClick={p.onMenu} />
      </div>
      {p.children}
    </div>
  );
}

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
