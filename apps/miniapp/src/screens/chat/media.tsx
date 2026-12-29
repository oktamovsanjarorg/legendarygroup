import type { ChatItem } from '@lg/contracts';
import { miniappMessages } from '@lg/i18n';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useChatMedia, useOpenChatMedia } from '../../data/chat.js';
import { useSheetBack } from '../../sheet-back.js';
import { IconButton } from './kit/index.js';

const c = miniappMessages.chat;

function Viewer({ src, onClose }: { src: string; onClose: () => void }) {
  useSheetBack(onClose);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);
  return createPortal(
    <div className="msg-fon msg-viewer" role="dialog" aria-modal="true" aria-label={c.media.photo}>
      <img src={src} alt={c.media.photo} />
      <IconButton icon="x" label={c.thread.close} onClick={onClose} />
    </div>,
    document.body,
  );
}

/** Rasm: kichigi pufakda (joyi oldindan band), bosilsa butun ekranda; ochilmasa — «Rasm» yozuvi. */
function Photo({ id }: { id: string }) {
  const { url } = useChatMedia(id, true);
  const [open, setOpen] = useState(false);
  const [broken, setBroken] = useState(false);
  const src = broken ? null : url;
  return (
    <>
      <button
        type="button"
        className="msg-photo"
        aria-label={c.thread.openPhoto}
        disabled={!src}
        onClick={() => setOpen(true)}
      >
        {src ? (
          <img src={src} alt={c.media.photo} draggable={false} onError={() => setBroken(true)} />
        ) : (
          c.media.photo
        )}
      </button>
      {open && src ? <Viewer src={src} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

function Voice({ id, label }: { id: string; label: string }) {
  const { url } = useChatMedia(id, true);
  return url ? <audio controls src={url} className="msg-voice" aria-label={label} /> : label;
}

/** Xabardagi rasm va ovoz — oʻzida; video va fayl — nomi va «Ochish». */
export function Media({ m, onFail }: { m: ChatItem; onFail: () => void }) {
  const open = useOpenChatMedia();
  const kind = m.mediaKind;
  if (!kind) return null;
  if (kind === 'photo') return <Photo id={m.id} />;
  if (kind === 'voice' || kind === 'audio') return <Voice id={m.id} label={c.media[kind]} />;
  return (
    <>
      {m.fileName ? `📎 ${m.fileName}` : c.media[kind]}
      <button type="button" className="u-bub-act" onClick={() => open(m.id, onFail)}>
        {c.thread.open}
      </button>
    </>
  );
}
