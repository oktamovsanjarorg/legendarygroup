import type { ChatDelivery, ChatItem } from '@lg/contracts';
import { spacePhones, miniappMessages } from '@lg/i18n';
import { Fragment } from 'react';
import { dayLabel, hhmm } from './format.js';
import { ChatBubble, SystemLine } from './kit/index.js';
import { Media } from './media.js';

const t = miniappMessages.chat.thread;
const MARK: Partial<Record<ChatDelivery, string>> = { sent: ' ✓', pending: ' …' };

const isBot = (m: ChatItem): boolean => m.kind !== 'message';

/** Botning bir qatorli xabari oʻquvchi/ota-onada — oʻrtadagi xizmat qatori. */
const SERVICE_MAX = 48;
const isService = (m: ChatItem): boolean =>
  isBot(m) &&
  !m.announcement &&
  (m.text ?? '').length <= SERVICE_MAX &&
  !(m.text ?? '').includes('\n');

function failureOf(m: ChatItem): string | undefined {
  if (m.delivery === 'blocked') return t.blocked;
  if (m.delivery === 'failed' || m.kind === 'undelivered') return isBot(m) ? t.botFailed : t.failed;
  return undefined;
}

/** Matn ustida kimdan: eʼlon, bot yoki (xodimda) javobni yozgan boshqa xodim. */
function fromOf(m: ChatItem, me: string | null): string | undefined {
  if (m.announcement) return t.announcement;
  if (isBot(m)) return t.bot;
  return m.authorName && m.authorName !== me ? m.authorName : undefined;
}

interface View {
  /** Oʻquvchi/ota-ona koʻrinishi: oʻngda uning oʻzi yozgani. Xodimda aksincha — xodim va bot. */
  mine: boolean;
  /** Xodimning ismi: oʻz javobi ustida ism yozilmaydi. */
  me: string | null;
  onFail: () => void;
}

function MessageItem({ m, next, v }: { m: ChatItem; next: boolean; v: View }) {
  if (v.mine && isService(m)) return <SystemLine>{`${m.text} · ${hhmm(m.createdAt)}`}</SystemLine>;
  // Botning oʻz xabarida belgi yoʻq (yetmagani qizil qatorda aytiladi) — faqat odam yozganida.
  const mark = m.delivery && !v.mine && !isBot(m) ? (MARK[m.delivery] ?? '') : '';
  return (
    <ChatBubble
      me={(m.direction === 'in') === v.mine}
      next={next}
      from={next ? undefined : fromOf(m, v.me)}
      time={`${hhmm(m.createdAt)}${mark}`}
      bad={v.mine ? undefined : failureOf(m)}
    >
      {m.kind === 'message' ? <Media m={m} onFail={v.onFail} /> : null}
      {m.text && spacePhones(m.text)}
    </ChatBubble>
  );
}

const sameSender = (a: ChatItem, b: ChatItem): boolean =>
  a.direction === b.direction &&
  isBot(a) === isBot(b) &&
  a.announcement === b.announcement &&
  a.authorName === b.authorName;

/** Yozishma qatorlari: kun oʻzgargan joyda belgi bilan. */
export function Entries({
  items,
  today,
  ...v
}: { items: readonly ChatItem[]; today: string } & View) {
  return (
    <>
      {items.map((m, i) => {
        const day = dayLabel(m.createdAt, today);
        const before = items[i - 1];
        const prev = before && dayLabel(before.createdAt, today) === day ? before : undefined;
        return (
          <Fragment key={m.id}>
            {prev ? null : <SystemLine day>{day}</SystemLine>}
            <MessageItem m={m} next={prev !== undefined && sameSender(m, prev)} v={v} />
          </Fragment>
        );
      })}
    </>
  );
}
