import { miniappMessages as t } from '@lg/i18n';
import { MenuButton, NavDrawer, type SideNavGroup, type TabItem } from '@lg/ui-tg';
import { useNavigate } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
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

/** Tab ildizlarida yuqori chapda «☰»: bosilsa — kompyuterdagi kabi boʻlimlar paneli. */
export function PhoneNavBar(p: { side: readonly SideNavGroup[]; path: string }) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  // Boshqa ekranga o'tilsa (Telegram «Orqaga» ham) — panel yopiladi.
  useEffect(() => setOpen(false), [p.path]);
  return (
    <>
      <header className="sticky top-0 z-30 flex h-12 items-center bg-surface/95 px-1 backdrop-blur">
        <MenuButton label={t.stabs.menu} onClick={() => setOpen(true)} />
      </header>
      <NavDrawer
        open={open}
        onClose={() => setOpen(false)}
        groups={p.side}
        active={p.path}
        brand={<Brand />}
        closeLabel={t.desk.close}
        onSelect={(i) => void navigate({ to: i.to })}
      />
    </>
  );
}
