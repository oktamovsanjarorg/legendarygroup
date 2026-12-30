import {
  ACTION_BAR_TYPING_SPACE,
  ActionBar,
  type BottomState,
  TAB_BAR_SPACE,
  TabBar,
  type TabItem,
  useBottomState,
  useTyping,
} from '@lg/ui-tg';
import { type CSSProperties, useState } from 'react';
import { activeTab } from './phone-nav.js';

/** Ochiq suhbat butun ekranda (Telegramdagidek): pastida yozish maydoni bor. */
const IN_CHAT = /^\/staff\/chat\/(?!new$)|^\/(chat|tickets)$/;

/** `action` — «Asosiy» va sahifaning tugmasi, `menu` — pastki menyu. */
export type BottomMode = 'menu' | 'action' | 'none';

interface Input {
  path: string;
  tabs: readonly TabItem[];
  state: BottomState;
  typing: boolean;
  /** Oldingi holat: maʼlumot kelguncha pastki qism almashmaydi. */
  last: BottomMode;
}

/**
 * Telefonda pastda nima turadi (T-565, 11-ux §4.1) — hamma rolda bir xil: sahifaning asosiy tugmasi
 * bor — «Asosiy» + tugma, yoʻq — menyu.
 */
export function bottomMode({ path, tabs, state, typing, last }: Input): BottomMode {
  if (IN_CHAT.test(path)) return 'none';
  if (state.main?.visible || state.secondary?.visible) return 'action';
  // Klaviatura ochiq — menyu yashirinadi (aks holda klaviatura ustiga sakraydi, T-175).
  if (typing) return 'none';
  const isRoot = path === '/' || tabs.some((t) => t.to === path);
  if (!isRoot && state.busy && last === 'action') return 'action';
  return tabs.length > 0 ? 'menu' : 'none';
}

/** `off` — kompyuter: yon menyu bor, tugma mazmun ustunida turadi. */
export function useBottomNav(path: string, tabs: readonly TabItem[], off: boolean) {
  const state = useBottomState();
  const typing = useTyping();
  const [last, setLast] = useState<BottomMode>('menu');
  const mode = off ? 'none' : bottomMode({ path, tabs, state, typing, last });
  if (mode !== last && mode !== 'none') setLast(mode);
  return { mode, typing };
}

/** Pastki qism hech narsani yopmaydi: sahifa ostida shuncha joy qoladi (menyu va tugmada bir xil). */
export function bottomSpace({ mode, typing }: { mode: BottomMode; typing: boolean }) {
  if (mode === 'none') return undefined;
  return {
    '--lg-tab-space': typing ? ACTION_BAR_TYPING_SPACE : TAB_BAR_SPACE,
    paddingBottom: 'var(--lg-tab-space)',
  } as CSSProperties;
}

export function BottomNav(p: {
  path: string;
  tabs: readonly TabItem[];
  mode: BottomMode;
  typing: boolean;
  onTab: (tab: TabItem) => void;
  onHome: () => void;
}) {
  if (p.mode === 'none') return null;
  if (p.mode === 'menu')
    return <TabBar items={p.tabs} active={activeTab(p.tabs, p.path)} onSelect={p.onTab} />;
  return <ActionBar typing={p.typing} onHome={p.typing || p.path === '/' ? undefined : p.onHome} />;
}
