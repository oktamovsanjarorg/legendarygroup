import type { ChatInbox, ChatInboxRow, ChatItem, ChatThread, MyChat } from '@lg/contracts';
import type { DraftState } from './use-draft.js';

/** Storybook va testlar uchun (prod'ga tushmaydi): namuna rasmdagi odamlar va suhbat. */
export const TODAY = '2026-12-29';
export const G9 = '11111111-1111-4111-8111-111111111111';
export const G10 = '22222222-2222-4222-8222-222222222222';
export const idOf = (n: number) => `0a0a0a0a-0a0a-4a0a-8a0a-0a0a0a0a0a0${n === 1 ? 'a' : n}`;

type Last = NonNullable<ChatInboxRow['last']>;
const last = (text: string, at: string, over: Partial<Last> = {}): Last => ({
  text,
  at,
  mediaKind: null,
  direction: 'in',
  delivered: false,
  ...over,
});
const person = (
  n: number,
  name: string,
  child: string | null,
  over: Partial<ChatInboxRow>,
): ChatInboxRow => ({
  userId: idOf(n),
  studentId: null,
  name,
  role: child ? 'guardian' : 'student',
  children: child ? [child] : [],
  groupIds: [],
  tags: [],
  last: null,
  unread: 0,
  problem: false,
  ...over,
});
const mine = { direction: 'out', delivered: true } as const;

export const inboxRows: ChatInboxRow[] = [
  person(1, 'Nodira Rahimova', 'Karimov Bekzod', {
    last: last('Ertaga kela olmaydi', '2026-12-29T11:20:00.000Z'),
    unread: 2,
  }),
  person(2, 'Rahimov Sardor', null, {
    last: last('Ustoz, 5-masalani tushunmadim', '2026-12-29T10:42:00.000Z'),
    unread: 1,
  }),
  person(3, 'Toʻrayeva Nargiza', 'Karimov Bekzod', {
    last: last('Rahmat, xabar beraman', '2026-12-29T08:15:00.000Z', mine),
  }),
  person(4, 'Tursunova Feruza', 'Tursunova Malika', {
    last: last('Toʻlovni ertaga qilsak boʻladimi?', '2026-12-28T13:05:00.000Z'),
    unread: 1,
  }),
  person(5, 'Aliyev Jasur', null, {
    last: last('📷 Rasm', '2026-12-28T09:30:00.000Z', { mediaKind: 'photo' }),
  }),
  person(6, 'Aliyev Anvar', 'Aliyev Jasur', {
    last: last('Yaxshi, ustozga aytaman', '2026-12-27T12:00:00.000Z', mine),
  }),
  person(7, 'Hamidova Kamola', null, {
    last: last('Tushundim, rahmat', '2026-12-26T07:10:00.000Z'),
  }),
];

export const inbox: ChatInbox = {
  items: inboxRows,
  groups: [],
  tags: ['debtor', 'unlinked', 'noParent', 'free', 'fresh', 'left'],
};

/** Guruh, teg, yetmagan xabar, ulanmagan oʻquvchi va hali yozishmagan odam bilan. */
export const fullInbox: ChatInbox = {
  ...inbox,
  groups: [
    { id: G9, name: 'Tarix 9-A' },
    { id: G10, name: 'Huquq 10' },
  ],
  items: [
    ...inboxRows.map((x, i) => ({ ...x, groupIds: [i % 2 ? G10 : G9], problem: i === 3 })),
    person(8, 'Abdurahmonova Gulchehraxon Abdujabborovna', 'Abdurahmonov Muhammadyusuf', {
      groupIds: [G9],
      tags: ['debtor'],
    }),
    person(9, 'Saidov Olim', null, {
      userId: null,
      studentId: '01900000-0000-7000-8000-0000000000b9',
      tags: ['unlinked'],
    }),
  ],
};

export const item = (over: Partial<ChatItem> & Pick<ChatItem, 'id'>): ChatItem => ({
  kind: 'message',
  direction: 'in',
  text: null,
  mediaKind: null,
  authorName: null,
  channel: 'bot',
  fileName: null,
  delivery: null,
  announcement: false,
  createdAt: '2026-12-28T12:00:00.000Z',
  ...over,
});

export const thread: ChatThread = {
  person: {
    userId: idOf(1),
    name: 'Nodira Rahimova',
    role: 'guardian',
    about: 'Karimov Bekzod',
    phone: '+998901112233',
    reachable: true,
    students: [{ studentId: '01900000-0000-7000-8000-0000000000b1', name: 'Karimov Bekzod' }],
  },
  waiting: true,
  items: [
    item({
      id: 'n:1',
      kind: 'bot',
      direction: 'out',
      text: 'Bot: Bekzod bugun darsga keldi',
      delivery: 'sent',
      createdAt: '2026-12-28T10:00:00.000Z',
    }),
    item({
      id: 'm2',
      text: 'Assalomu alaykum. Vazifani topshirdi',
      createdAt: '2026-12-28T12:02:00.000Z',
    }),
    item({
      id: 'm3',
      direction: 'out',
      text: 'Yaxshi, rahmat',
      authorName: 'Dilnoza Admin',
      channel: 'app',
      delivery: 'sent',
      createdAt: '2026-12-28T12:10:00.000Z',
    }),
    item({ id: 'm4', text: 'Bekzodning isitmasi bor', createdAt: '2026-12-29T11:19:00.000Z' }),
    item({ id: 'm5', text: 'Ertaga kela olmaydi', createdAt: '2026-12-29T11:20:00.000Z' }),
  ],
};
export const ME = 'Dilnoza Admin';

/** Eʼlon, boshqa xodim javobi, yetmagan xabarlar, fayl va ovoz. */
export const richThread: ChatThread = {
  ...thread,
  items: [
    item({
      id: 'n:0',
      kind: 'bot',
      direction: 'out',
      announcement: true,
      text: '1–5-yanvar kunlari dars yoʻq.\nBayramingiz bilan!',
      delivery: 'sent',
      createdAt: '2026-12-20T09:00:00.000Z',
    }),
    ...thread.items,
    item({
      id: 'n:9',
      kind: 'undelivered',
      direction: 'out',
      text: 'Toʻlov eslatmasi',
      delivery: 'failed',
      createdAt: '2026-12-29T11:21:00.000Z',
    }),
    item({
      id: 'm6',
      direction: 'out',
      text: 'Tuzalib ketsin',
      authorName: 'Sherzod Ustoz',
      channel: 'app',
      delivery: 'blocked',
      createdAt: '2026-12-29T11:22:00.000Z',
    }),
    item({ id: 'm7', mediaKind: 'voice', createdAt: '2026-12-29T11:23:00.000Z' }),
    item({
      id: 'm8',
      mediaKind: 'document',
      fileName: 'maʼlumotnoma.pdf',
      channel: 'app',
      createdAt: '2026-12-29T11:24:00.000Z',
    }),
  ],
};

export const myChat: MyChat = {
  items: [
    item({ id: 'n:1', kind: 'bot', direction: 'out', text: 'Bekzod bugun darsga keldi' }),
    item({ id: 'm2', text: 'Assalomu alaykum. Ertaga kela olmaymiz', channel: 'app' }),
    item({
      id: 'm3',
      direction: 'out',
      text: 'Tushunarli, rahmat',
      channel: 'app',
      createdAt: '2026-12-29T05:05:00.000Z',
    }),
  ],
};

const noop = () => undefined;
export const draftOf = (over: Partial<DraftState> = {}): DraftState => ({
  text: '',
  change: noop,
  file: null,
  attach: noop,
  detach: noop,
  send: () => Promise.resolve(),
  busy: false,
  note: null,
  setNote: noop,
  ...over,
});
