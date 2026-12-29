import type { ChatInboxRow } from '@lg/contracts';
import { miniappMessages } from '@lg/i18n';
import { useEffect, useRef } from 'react';
import { listWhen, parentOf } from './format.js';
import { personKey } from './inbox-model.js';
import { Avatar, ChatRow } from './kit/index.js';
import type { Selection } from './use-selection.js';

const c = miniappMessages.chat;
export type GroupName = (id: string) => string | undefined;

/** Ism yonidagi kulrang yozuv: guruhi yoki kimning ota-onasi. */
export function noteOf(x: ChatInboxRow, groupName: GroupName): string {
  if (x.role === 'guardian') return parentOf(x.children);
  return x.groupIds.flatMap((id) => groupName(id) ?? []).join(', ') || c.row.student;
}

/** Ism ostidagi bitta qator: oxirgi xabar. */
export function lastLine(x: ChatInboxRow): { who?: string; text: string } {
  if (x.userId === null) return { text: c.row.unconnected };
  if (!x.last) return { text: c.row.noMessages };
  const { text, mediaKind, direction } = x.last;
  const media = mediaKind ? c.media[mediaKind] : '';
  // Matnsiz media: server matn oʻrniga ham shu yozuvni beradi — takrorlanmasin.
  const line = text === media ? text : [media, text].filter(Boolean).join(' ');
  return direction === 'out' ? { who: c.row.you, text: line } : { text: line };
}

export function PersonLine({
  x,
  groupName,
  onOpen,
  today,
  pick,
  opened = false,
}: {
  x: ChatInboxRow;
  groupName: GroupName;
  onOpen: () => void;
  /** Berilsa — vaqt, javob kutayotganlar soni va ✓ koʻrinadi. */
  today?: string;
  pick?: Selection | undefined;
  opened?: boolean;
}) {
  const id = x.userId;
  const live = today
    ? {
        time: x.last ? listWhen(x.last.at, today) : undefined,
        unread: x.unread,
        sent: x.last?.direction === 'out' && x.last.delivered,
        bad: x.problem ? c.undelivered.badge : undefined,
      }
    : {};
  return (
    <ChatRow
      avatar={<Avatar name={x.name} size={50} colorKey={personKey(x)} />}
      name={x.name}
      note={noteOf(x, groupName)}
      {...lastLine(x)}
      {...live}
      selected={opened}
      picked={pick?.selecting && id !== null ? pick.isPicked(id) : undefined}
      pickLabel={c.row.pick}
      onPick={pick && id !== null ? () => pick.toggle(id) : undefined}
      onOpen={onOpen}
    />
  );
}

/** Roʻyxat; ochiq chat koʻrinmay qolsa — koʻrinadigan joyga suriladi. */
export function ChatRows({
  items,
  today,
  groupName,
  pick,
  opened,
  onOpen,
}: {
  items: readonly ChatInboxRow[];
  today: string;
  groupName: GroupName;
  pick: Selection;
  /** Oʻngda ochiq chat (kompyuter). */
  opened: string | undefined;
  onOpen: (x: ChatInboxRow) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (opened)
      box.current?.querySelector('[aria-current="true"]')?.scrollIntoView?.({ block: 'nearest' });
  }, [opened]);
  return (
    <div ref={box} data-testid="thread-list">
      {items.map((x) => (
        <PersonLine
          key={personKey(x)}
          x={x}
          today={today}
          groupName={groupName}
          pick={pick}
          opened={opened !== undefined && opened === x.userId}
          onOpen={() => onOpen(x)}
        />
      ))}
    </div>
  );
}

export interface PinnedAnnouncements {
  /** Oxirgi eʼlon; hali yoʻq boʻlsa — `null`. */
  last: { text: string; at: string } | null;
  onOpen: () => void;
}

/** Tepaga qadalgan «Eʼlonlar»: oxirgi eʼlon matni va vaqti. */
export function AnnounceLine({ a, today }: { a: PinnedAnnouncements; today: string }) {
  return (
    <ChatRow
      avatar={<Avatar name={c.inbox.announcements} size={50} glyph="📢" />}
      name={c.inbox.announcements}
      text={a.last?.text ?? c.inbox.announcementsSub}
      time={a.last ? listWhen(a.last.at, today) : undefined}
      pinned={c.inbox.pinned}
      onOpen={a.onOpen}
    />
  );
}

/** «Yetib bormagan» papkasi tepasida: toʻliq roʻyxatlar (qayta yuborish, botni bloklaganlar). */
export interface UndeliveredLink {
  key: 'undelivered' | 'botBlocked';
  onOpen: () => void;
}
const LINKS = {
  undelivered: { name: c.undelivered.list, text: c.undelivered.listSub, glyph: '⚠️' },
  botBlocked: { name: c.undelivered.blocked, text: c.undelivered.blockedSub, glyph: '🚫' },
} as const;

export const UndeliveredLinks = ({ links }: { links: readonly UndeliveredLink[] }) => (
  <>
    {links.map(({ key, onOpen }) => (
      <ChatRow
        key={key}
        avatar={<Avatar name={LINKS[key].name} size={50} glyph={LINKS[key].glyph} />}
        name={LINKS[key].name}
        text={LINKS[key].text}
        onOpen={onOpen}
      />
    ))}
  </>
);
