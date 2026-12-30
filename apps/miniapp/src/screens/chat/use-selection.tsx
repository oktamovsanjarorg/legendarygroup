import type { ChatInboxRow } from '@lg/contracts';
import { miniappMessages } from '@lg/i18n';
import { type ReactNode, useState } from 'react';
import { toggled } from './inbox-model.js';
import { PickBar, Toast } from './kit/index.js';
import { type SendMany, SendSheet } from './send-sheet.js';
import { useNote } from './use-note.js';

const i = miniappMessages.chat.inbox;

export interface Selection {
  selecting: boolean;
  isPicked: (id: string) => boolean;
  toggle: (id: string) => void;
  start: () => void;
  /** Sarlavha va qidiruv oʻrnidagi panel (`shown` — «Hammasi» shularni belgilaydi). */
  bar: (shown: readonly ChatInboxRow[]) => ReactNode;
  extras: ReactNode;
}

/** Roʻyxatda belgilash va «Tanlanganlarga xabar». Papka yoki filtr oʻzgarsa ham tanlov saqlanadi. */
export function useSelection(all: readonly ChatInboxRow[], send: SendMany): Selection {
  const [picked, setPicked] = useState<string[] | null>(null);
  const [writing, setWriting] = useState(false);
  const [note, setNote] = useNote();
  const people = all.filter((x) => x.userId !== null && picked?.includes(x.userId));
  const addAll = (shown: readonly ChatInboxRow[]) =>
    setPicked([...new Set([...(picked ?? []), ...shown.flatMap((x) => x.userId ?? [])])]);
  const done = (text: string) => {
    setWriting(false);
    setPicked(null);
    setNote(text);
  };
  const title =
    people.length === 0 ? i.selectNone : i.selected.replace('{n}', String(people.length));
  return {
    selecting: picked !== null,
    isPicked: (id) => picked?.includes(id) === true,
    toggle: (id) => setPicked(toggled(picked ?? [], id)),
    start: () => setPicked(picked ?? []),
    bar: (shown) =>
      picked ? (
        <PickBar
          title={title}
          closeLabel={i.cancelSelect}
          allLabel={i.selectAll}
          sendLabel={i.write}
          disabled={people.length === 0}
          onClose={() => setPicked(null)}
          onAll={() => addAll(shown)}
          onSend={() => setWriting(true)}
        />
      ) : null,
    extras: (
      <>
        {writing ? (
          <SendSheet people={people} send={send} onClose={() => setWriting(false)} onSent={done} />
        ) : null}
        {note ? <Toast>{note}</Toast> : null}
      </>
    ),
  };
}
