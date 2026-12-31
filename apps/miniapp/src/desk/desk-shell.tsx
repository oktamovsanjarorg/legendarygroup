import { miniappMessages as t } from '@lg/i18n';
import {
  activeItem,
  type Command,
  CommandPalette,
  modKey,
  SideNav,
  type SideNavGroup,
  type SideNavItem,
  useHotkey,
  useWebApp,
} from '@lg/ui-tg';
import { useNavigate } from '@tanstack/react-router';
import { UserRound } from 'lucide-react';
import { type ReactNode, useCallback, useMemo, useState } from 'react';
import { useMe } from '../session/session.js';
import { useQuickStudents } from './desk-data.js';
import { Brand, TopBar, UserCard } from './desk-parts.js';

const d = t.desk;

interface DeskShellProps {
  path: string;
  side: readonly SideNavGroup[];
  /** Yon menyuda koʻrinmaydigan, faqat qidiruvda chiqadigan bandlar. */
  hidden: readonly SideNavItem[];
  /** `null` — bosh sahifa. */
  onBack: (() => void) | null;
  children: ReactNode;
}

/** Buyruqlar: barcha bo'limlar + yozilganga qarab o'quvchilar. */
function useCommands({ side, hidden }: Pick<DeskShellProps, 'side' | 'hidden'>, query: string) {
  const navigate = useNavigate();
  const students = useQuickStudents(query);
  const commands = useMemo<Command[]>(
    () =>
      [...side, { title: t.sideMenu.other, items: hidden }].flatMap((g) =>
        g.items.map((i) => ({
          key: i.to,
          label: i.label,
          group: g.title,
          icon: i.icon,
          run: () => void navigate({ to: i.to }),
        })),
      ),
    [side, hidden, navigate],
  );
  const dynamic = () => ({
    before: (students.data ?? []).map((s) => ({
      key: `student:${s.id}`,
      label: `${s.fullName} · LG-${s.code}`,
      group: d.students,
      icon: UserRound,
      run: () => void navigate({ to: '/staff/student/$id', params: { id: s.id } }),
    })),
    after: [],
  });
  return { commands, dynamic };
}

/** Qidiruv — xodimga (Ctrl/⌘ K). */
function useDeskSearch(open: () => void) {
  const { activeRole } = useMe();
  const search = activeRole !== 'student' && activeRole !== 'guardian';
  useHotkey('k', open, search);
  return search ? open : undefined;
}

/**
 * Kompyuter qobig'i (T-174): chapda yon panel (logo, bo'limlar, foydalanuvchi), tepada qidiruv.
 * Ctrl/⌘ K — buyruqlar oynasi. Telefon kengligida ishlatilmaydi.
 */
export function DeskShell(p: DeskShellProps) {
  const navigate = useNavigate();
  const me = useMe();
  const mod = modKey(useWebApp().platform);
  const [palette, setPalette] = useState(false);
  const [query, setQuery] = useState('');
  const openPalette = useCallback(() => setPalette(true), []);
  const onSearch = useDeskSearch(openPalette);
  const { commands, dynamic } = useCommands(p, palette ? query : '');
  const current = activeItem(p.side, p.path);
  const title = onSearch
    ? undefined
    : p.side.flatMap((g) => g.items).find((i) => i.to === current)?.label;

  return (
    <div className="group/desk flex min-h-screen">
      <SideNav
        groups={p.side}
        active={p.path}
        onSelect={(i) => void navigate({ to: i.to })}
        brand={<Brand />}
        footer={
          <UserCard
            name={me.fullName}
            role={me.activeRole}
            onSettings={() => void navigate({ to: '/settings' })}
          />
        }
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar onBack={p.onBack} title={title} mod={mod} {...(onSearch ? { onSearch } : {})} />
        <div className="min-w-0 flex-1">{p.children}</div>
      </div>
      <CommandPalette
        open={palette}
        onClose={() => setPalette(false)}
        commands={commands}
        dynamic={dynamic}
        onQuery={setQuery}
        placeholder={d.palette}
        empty={d.empty}
        closeLabel={d.close}
      />
    </div>
  );
}
