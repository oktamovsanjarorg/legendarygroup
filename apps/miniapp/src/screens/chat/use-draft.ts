import { type ChatSendRequest, FILE_PURPOSES } from '@lg/contracts';
import { miniappMessages } from '@lg/i18n';
import { errorText } from '@lg/ui-core';
import { useHaptic } from '@lg/ui-tg';
import { useRef, useState } from 'react';
import { useNote } from './use-note.js';

const t = miniappMessages.chat.thread;
const RULE = FILE_PURPOSES.chat;

/** Yozib ulgurilmagan matn: chatdan chiqib qaytsa yoʻqolmaydi (shu seansda). */
const drafts = new Map<string, string>();

/** Biriktirilgan fayl: `part` — yuklanyapti (foiz), `failed` — ketmadi, qayta urinish mumkin. */
interface Attached {
  file: File;
  id?: string;
  part?: number;
  failed?: boolean;
}
class UploadFailed extends Error {}

export type Deliver = (m: ChatSendRequest) => Promise<unknown>;
export type Upload = (file: File, onPart: (percent: number) => void) => Promise<string>;

const allowed = (f: File): boolean =>
  f.size <= RULE.maxBytes && (RULE.mimes as readonly string[]).includes(f.type);

/** Kalit: oʻsha xabarning takrori shu kalit bilan ketadi, matn yoki fayl oʻzgarsa — yangisi. */
function useKey() {
  const tried = useRef<{ key: string; body: string; file: File | undefined } | null>(null);
  const keyOf = (body: string, file: File | undefined): string => {
    const last = tried.current;
    const key = last?.body === body && last.file === file ? last.key : crypto.randomUUID();
    tried.current = { key, body, file };
    return key;
  };
  return { keyOf, reset: () => (tried.current = null) };
}

/** Biriktirilgan fayl va uni yuklash; yuklangani xatodan keyin qayta yuklanmaydi. */
function useFile(upload: Upload) {
  const [file, setFile] = useState<Attached | null>(null);
  const set = (over: Omit<Attached, 'file'>) =>
    setFile((now) => (now && now.file === file?.file ? { file: now.file, ...over } : now));
  const ready = async (): Promise<Pick<ChatSendRequest, 'fileId' | 'fileName'>> => {
    if (!file) return {};
    const fileName = file.file.name.slice(-200) || undefined;
    if (file.id) return { fileId: file.id, fileName };
    set({ part: 0 });
    try {
      const id = await upload(file.file, (part) => set({ part }));
      set({ id });
      return { fileId: id, fileName };
    } catch {
      throw new UploadFailed(t.uploadFailed);
    }
  };
  const fail = () =>
    setFile((now) => now && { file: now.file, failed: true, ...(now.id ? { id: now.id } : {}) });
  return { file, setFile, ready, fail };
}

/**
 * Yozish joyi: matn yoki izohli rasm/PDF. Takror bosish yoki uzilib qayta urinish — bitta xabar
 * (`key`). `id` — qoralama kimniki.
 */
export function useDraft(id: string, deliver: Deliver, upload: Upload) {
  const haptic = useHaptic();
  const [text, setText] = useState(() => drafts.get(id) ?? '');
  const [note, setNote] = useNote();
  const [busy, setBusy] = useState(false);
  const { file, setFile, ready, fail } = useFile(upload);
  const { keyOf, reset } = useKey();
  const change = (v: string) => {
    drafts.set(id, v);
    setText(v);
  };
  const send = async (): Promise<void> => {
    const body = text.trim();
    if ((!body && !file) || busy) return;
    setBusy(true);
    try {
      const key = keyOf(body, file?.file);
      await deliver({ text: body, key, ...(await ready()) });
      // Yuborilayotganda yozilgani qoladi.
      if ((drafts.get(id) ?? '').trim() === body) change('');
      setFile(null);
      reset();
      haptic.success();
    } catch (e) {
      haptic.error();
      setNote(e instanceof UploadFailed ? e.message : errorText(e));
      fail();
    } finally {
      setBusy(false);
    }
  };
  const attach = (picked: File) => {
    if (busy) return;
    if (allowed(picked)) setFile({ file: picked });
    else setNote(t.badFile);
  };
  const detach = () => setFile(null);
  return { text, change, file, attach, detach, send, busy, note, setNote };
}
export type DraftState = ReturnType<typeof useDraft>;
