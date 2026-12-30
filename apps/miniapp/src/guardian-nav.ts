import { miniappMessages as t } from '@lg/i18n';
import type { TabItem } from '@lg/ui-tg';
import { BarChart3, Ellipsis, House, Wallet } from 'lucide-react';

const m = t.bottomNav;

/**
 * Ota-ona pastki menyusi (T-565, Sanjar 2026-12-30: tugmasi yoʻq sahifada menyu tursin). Bosh sahifa
 * bitta ekranligicha qoladi (42-band); «Koʻproq» — sozlamalar va markaz bilan bogʻlanish.
 */
export const GUARDIAN_NAV: readonly (TabItem & { permission?: string })[] = [
  { screen: 'MG-01', to: '/', label: m.home, icon: House },
  { screen: 'MG-02', to: '/results', label: m.results, icon: BarChart3 },
  // Xodim ota-ona panelini koʻrganda moliyasiz (ustoz) — toʻlovlar yoʻq (skd T-373 kabi).
  {
    screen: 'MG-05',
    to: '/payments',
    label: m.payments,
    icon: Wallet,
    permission: 'billing.view',
  },
  { screen: 'C-04', to: '/settings', label: m.more, icon: Ellipsis },
];
