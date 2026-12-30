import { FILE_PURPOSES } from '@lg/contracts';
import { miniappMessages } from '@lg/i18n';
import { Composer, Icon } from './kit/index.js';
import type { DraftState } from './use-draft.js';

const c = miniappMessages.chat;
const ACCEPT = FILE_PURPOSES.chat.mimes.join(',');

/** Yozish joyi va biriktirilgan fayl nomi (matn — uning izohi). */
export function Writer({ d, placeholder }: { d: DraftState; placeholder: string }) {
  const send = () => void d.send();
  return (
    <>
      {d.file ? (
        <div className="u-inp-file" data-testid="attached">
          <Icon name="clip" />
          <span>{d.file.file.name}</span>
          {d.file.part === undefined ? null : <b role="status">{`${d.file.part}%`}</b>}
          {d.file.failed ? (
            <button type="button" className="u-inp-again" onClick={send}>
              {c.retry}
            </button>
          ) : null}
          <button type="button" aria-label={c.thread.detach} disabled={d.busy} onClick={d.detach}>
            <Icon name="x" />
          </button>
        </div>
      ) : null}
      <Composer
        value={d.text}
        onChange={d.change}
        onSend={send}
        placeholder={d.file ? c.thread.caption : placeholder}
        sendLabel={c.thread.send}
        ready={d.file !== null}
        busy={d.busy}
        attach={{ label: c.thread.attach, accept: ACCEPT, onFile: d.attach }}
      />
    </>
  );
}
