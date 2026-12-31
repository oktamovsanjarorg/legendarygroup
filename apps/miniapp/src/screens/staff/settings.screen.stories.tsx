import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { applyNotice } from '../../data/staff-notices.js';
import { emptyCard, type SettingsSection, toForm } from '../../data/staff-settings.js';
import { SettingsMenuView } from './settings-menu.js';
import { NoticesView } from './notices.js';
import { CardsView, CardView } from './cards.js';
import { SettingsSectionView, StartView } from './settings.js';
import { cards, settings, start } from './settings-mock.js';

const noop = () => undefined;
const meta: Meta = { title: 'miniapp/Xodim/MS-32 Sozlamalar' };
export default meta;
type Story = StoryObj<typeof meta>;

const section = (x: SettingsSection): Story => ({
  render: () => (
    <SettingsSectionView
      section={x}
      form={toForm(settings)}
      onForm={noop}
      saving={false}
      onSave={noop}
      logo={{ kind: 'empty' }}
      onPickLogo={noop}
    />
  ),
});

export const MS32_Menu: Story = {
  tags: ['primary'],
  render: () => (
    <SettingsMenuView
      onOpen={noop}
      debtReset
      summary={{ cards: cards.length, center: settings.centerInfo.name }}
    />
  ),
};
function Notices() {
  const [s, setS] = useState(settings);
  return (
    <NoticesView
      value={s.notices}
      onToggle={(c) => setS((x) => applyNotice(x, c))}
      onDay={(weeklyReportDay) =>
        setS((x) => applyNotice(x, { weeklyReportDay, previous: x.notices.weeklyReportDay }))
      }
    />
  );
}
/** T-568: xabar turi × oʻquvchi / ota-ona. */
export const MS32d_Notices: Story = { tags: ['primary'], render: () => <Notices /> };
export const MS32a_Center: Story = section('center');
export const MS32a_Billing: Story = section('billing');
export const MS32a_Penalty: Story = section('penalty');
export const MS32a_Times: Story = section('times');
export const MS32b_Cards: Story = {
  render: () => <CardsView cards={cards} onOpen={noop} onAdd={noop} />,
};
export const MS32b_NoCards: Story = {
  render: () => <CardsView cards={[]} onOpen={noop} onAdd={noop} />,
};
export const MS32b_NewCard: Story = {
  render: () => (
    <CardView
      form={emptyCard}
      saved={null}
      saving={false}
      onForm={noop}
      onSave={noop}
      onPrimary={noop}
      onRemove={noop}
    />
  ),
};
export const MS32c_Start: Story = { render: () => <StartView state={start} onStep={noop} /> };
