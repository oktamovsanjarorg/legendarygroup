import { miniappMessages as t } from '@lg/i18n';
import {
  activeItem,
  type Command,
  CommandPalette,
  LoadingState,
  modKey,
  PassiveControls,
  SideNav,
  type SideNavGroup,
  type SideNavItem,
  useHotkey,
  useWebApp,
} from '@lg/ui-tg';
import { useNavigate } from '@tanstack/react-router';
import { Sparkles, UserRound } from 'lucide-react';
import { type ReactNode, Suspense, useCallback, useMemo, useState } from 'react';
import { useAssistantChat } from '../data/assistant.js';
import { staff } from '../role-bundles.js';
import { useMe } from '../session/session.js';
import { useQuickStudents } from './desk-data.js';
import { AssistantPanel, Brand, TopBar, UserCard } from './desk-parts.js';

const d = t.desk;
const StaffAssistantPage = staff('StaffAssistantPage');
const ASSISTANT_PATH = '/staff/assistant';

interface DeskShellProps {
  path: string;
  side: readonly SideNavGroup[];
  /** Yon menyuda koʻrinmaydigan, faqat qidiruvda chiqadigan bandlar. */
  hidden: readonly SideNavItem[];
  /** `null` — bosh sahifa. */
  onBack: (() => void) | null;
  children: ReactNode;
}

/** Buyruqlar: barcha bo'limlar + yozilganga qarab o'quvchilar va yordamchiga savol. */
function useCommands(
  { side, hidden }: Pick<DeskShellProps, 'side' | 'hidden'>,
  query: string,
  /** `null` — yordamchiga ruxsat yoʻq. */
  openAssistant: (() => void) | null,
) {
  const navigate = useNavigate();
  const chat = useAssistantChat();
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
  const dynamic = (q: string) => ({
    before: (students.data ?? []).map((s) => ({
      key: `student:${s.id}`,
      label: `${s.fullName} · LG-${s.code}`,
      group: d.students,
      icon: UserRound,
      run: () => void navigate({ to: '/staff/student/$id', params: { id: s.id } }),
    })),
    after: openAssistant
      ? [
          {
            key: 'ask',
            label: d.ask.replace('{q}', q),
            icon: Sparkles,
            run: () => {
              openAssistant();
              chat.ask(q);
            },
          },
        ]
      : [],
  });
  return { commands, dynamic };
}

/** O'ng paneldagi yordamchi: Telegram tugmalari asosiy ekranniki bo'lib qoladi. */
function Assistant({ onClose }: { onClose: () => void }) {
  return (
    <AssistantPanel onClose={onClose}>
      <PassiveControls>
        <Suspense fallback={<LoadingState />}>
          <StaffAssistantPage />
        </Suspense>
      </PassiveControls>
    </AssistantPanel>
  );
}

/** Yuqori panel asboblari: yordamchi — ruxsati borga (server ham shuni talab qiladi), qidiruv — xodimga. */
function useDeskTools(openSearch: () => void, toggleAssistant: () => void) {
  const { activeRole, permissions } = useMe();
  const search = activeRole !== 'student' && activeRole !== 'guardian';
  const assistant = permissions.includes('student.manage');
  useHotkey('k', openSearch, search);
  useHotkey('j', toggleAssistant, assistant);
  return {
    onSearch: search ? openSearch : undefined,
    onAssistant: assistant ? toggleAssistant : undefined,
  };
}

/**
 * Kompyuter qobig'i (T-174): chapda yon panel (logo, bo'limlar, foydalanuvchi), tepada qidiruv va
 * AI yordamchi tugmasi, o'ngda — yordamchi paneli (sahifani yopmasdan). Ctrl/⌘ K — buyruqlar
 * oynasi, Ctrl/⌘ J — yordamchi. Telefon kengligida ishlatilmaydi.
 */
export function DeskShell(p: DeskShellProps) {
  const navigate = useNavigate();
  const me = useMe();
  const mod = modKey(useWebApp().platform);
  const [palette, setPalette] = useState(false);
  const [assistant, setAssistant] = useState(false);
  const [query, setQuery] = useState('');
  const openPalette = useCallback(() => setPalette(true), []);
  const toggleAssistant = useCallback(() => setAssistant((a) => !a), []);
  const tools = useDeskTools(openPalette, toggleAssistant);
  const { commands, dynamic } = useCommands(
    p,
    palette ? query : '',
    tools.onAssistant ? () => setAssistant(true) : null,
  );
  // Yordamchi sahifasining o'zida panel kerak emas.
  const panel = assistant && p.path !== ASSISTANT_PATH;
  const current = activeItem(p.side, p.path);
  const title = tools.onSearch
    ? undefined
    : p.side.flatMap((g) => g.items).find((i) => i.to === current)?.label;

  return (
    <div className="group/desk flex min-h-screen" data-panel={panel || undefined}>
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
        <TopBar onBack={p.onBack} title={title} mod={mod} assistant={panel} {...tools} />
        <div className="min-w-0 flex-1">{p.children}</div>
      </div>
      {panel && <Assistant onClose={() => setAssistant(false)} />}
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
