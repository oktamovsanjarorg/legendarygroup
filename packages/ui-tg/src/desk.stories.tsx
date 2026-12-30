import type { Meta, StoryObj } from '@storybook/react-vite';
import { Bell, CircleAlert, Phone } from 'lucide-react';
import { useState } from 'react';
import { DeskButton, DeskHeader, DeskPage, DeskStats, StatTile } from './desk-page.js';
import { DataTable, type SortState } from './desk-table.js';
import { HeroCard } from './hero-card.js';

const meta = { title: 'ui-tg/Desk' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const ROWS = [
  { id: '1', name: 'Anvar Aliyev', group: 'Ingliz tili B1', debt: '1 200 000' },
  { id: '2', name: 'Zarina Umarova', group: 'Matematika 9-sinf', debt: '600 000' },
];

function Page() {
  const [sort, setSort] = useState<SortState>({ key: 'name', dir: 'asc' });
  return (
    <DeskPage>
      <DeskHeader title="Qarzdorlar">
        <DeskButton icon={Bell} onClick={() => undefined}>
          2 kishiga eslatish
        </DeskButton>
      </DeskHeader>
      <DeskStats>
        <HeroCard cells={[{ key: 's', value: '1 800 000', label: 'soʻm qarz' }]} />
        <StatTile icon={CircleAlert} tone="red" value="1" label="30 kundan oshgan" danger />
        <StatTile icon={Phone} tone="green" value="0" label="qoʻngʻiroq kerak" />
      </DeskStats>
      <DataTable
        label="Qarzdorlar"
        columns={[
          { key: 'name', head: 'Oʻquvchi', sort: 'asc', cell: (r) => r.name },
          { key: 'group', head: 'Guruh', from: 'sm', cell: (r) => r.group, below: (r) => r.group },
          { key: 'debt', head: 'Qarzi, soʻm', align: 'right', sort: 'desc', cell: (r) => r.debt },
        ]}
        rows={ROWS}
        rowKey={(r) => r.id}
        sort={sort}
        onSort={setSort}
        onOpen={() => undefined}
      />
    </DeskPage>
  );
}

export const Table: Story = { render: () => <Page /> };
