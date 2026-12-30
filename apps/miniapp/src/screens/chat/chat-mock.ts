import type { ChatItem, ChatThread, ChatThreadRow, MyChat } from '@lg/contracts';

/** Storybook va testlar uchun (prod'ga tushmaydi). */
const item = (over: Partial<ChatItem> & Pick<ChatItem, 'id'>): ChatItem => ({
  kind: 'message',
  direction: 'in',
  text: null,
  mediaKind: null,
  authorName: null,
  channel: 'bot',
  fileName: null,
  delivery: null,
  announcement: false,
  createdAt: '2026-12-12T05:00:00Z',
  ...over,
});

export const threadRows: ChatThreadRow[] = [
  {
    userId: '01900000-0000-7000-8000-0000000000a1',
    name: 'Rustamov Anvar',
    role: 'guardian',
    about: 'Ali Rustamov',
    lastText: 'Ertaga darsga kela olmaymiz',
    lastAt: '2026-12-12T05:10:00Z',
    lastDirection: 'in',
    waiting: true,
    unread: 2,
    problem: false,
  },
  {
    userId: '01900000-0000-7000-8000-0000000000a2',
    name: 'Malika Yusupova',
    role: 'student',
    about: 'IELTS-1',
    lastText: 'Rahmat!',
    lastAt: '2026-12-11T12:00:00Z',
    lastDirection: 'out',
    waiting: false,
    unread: 0,
    problem: true,
  },
];

export const thread: ChatThread = {
  person: {
    userId: '01900000-0000-7000-8000-0000000000a1',
    name: 'Rustamov Anvar',
    role: 'guardian',
    about: 'Ali Rustamov',
    phone: '+998901112233',
    reachable: true,
    students: [{ studentId: '01900000-0000-7000-8000-0000000000b1', name: 'Ali Rustamov' }],
  },
  waiting: true,
  items: [
    item({
      id: 'n:1',
      kind: 'bot',
      direction: 'out',
      text: 'Farzandingiz bugun keldi ✅',
      createdAt: '2026-12-11T09:00:00Z',
    }),
    item({
      id: 'n:2',
      kind: 'undelivered',
      direction: 'out',
      text: 'Toʻlov eslatmasi',
      createdAt: '2026-12-11T10:00:00Z',
    }),
    item({
      id: 'm1',
      text: 'Assalomu alaykum. Ertaga darsga kela olmaymiz',
      createdAt: '2026-12-12T05:00:00Z',
    }),
    item({
      id: 'm2',
      direction: 'out',
      text: 'Tushunarli, rahmat!',
      authorName: 'Admin Dilnoza',
      channel: 'app',
      createdAt: '2026-12-12T05:05:00Z',
    }),
    item({ id: 'm3', mediaKind: 'voice', createdAt: '2026-12-12T05:10:00Z' }),
  ],
};

export const myChat: MyChat = {
  items: [
    item({ id: 'm1', text: 'Assalomu alaykum. Ertaga darsga kela olmaymiz', channel: 'app' }),
    item({
      id: 'm2',
      direction: 'out',
      text: 'Tushunarli, rahmat!',
      channel: 'app',
      createdAt: '2026-12-12T05:05:00Z',
    }),
  ],
};
