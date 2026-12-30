import {
  CHAT_TEXT_MAX,
  type ChatInboxRow,
  type ChatSendManyRequest,
  type ChatSendManyResult,
} from '@lg/contracts';
import { miniappMessages } from '@lg/i18n';
import { errorText } from '@lg/ui-core';
import { useState } from 'react';
import { Banner, Button, Note, Sheet, TextField } from './kit/index.js';

const i = miniappMessages.chat.inbox;
export type SendMany = (body: ChatSendManyRequest) => Promise<ChatSendManyResult>;

const sentNote = (r: ChatSendManyResult): string =>
  (r.missed > 0 ? i.sentMissed : i.sent)
    .replace('{n}', String(r.sent))
    .replace('{m}', String(r.missed));

/** Yuborishdan oldin — nechta odamga borishi va roʻyxat; bitta bosish — bitta xabar (`key`). */
export function SendSheet({
  people,
  send,
  onClose,
  onSent,
}: {
  people: readonly ChatInboxRow[];
  send: SendMany;
  onClose: () => void;
  onSent: (note: string) => void;
}) {
  const [text, setText] = useState('');
  const [key] = useState(() => crypto.randomUUID());
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const n = String(people.length);
  const submit = async () => {
    setBusy(true);
    setFailed(null);
    try {
      const userIds = people.flatMap((x) => x.userId ?? []);
      onSent(sentNote(await send({ userIds, text: text.trim(), key })));
    } catch (e) {
      setFailed(errorText(e));
      setBusy(false);
    }
  };
  return (
    <Sheet title={i.sheetTitle.replace('{n}', n)} onClose={onClose} closeLabel={i.cancelSelect}>
      {failed ? <Banner>{failed}</Banner> : null}
      <Note>{people.map((x) => x.name).join(', ')}</Note>
      <TextField label={i.text} value={text} max={CHAT_TEXT_MAX} onChange={setText} />
      <Button onClick={() => void submit()} disabled={busy || !text.trim()}>
        {i.send.replace('{n}', n)}
      </Button>
    </Sheet>
  );
}
