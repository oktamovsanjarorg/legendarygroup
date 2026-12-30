import type {
  ChatInbox,
  ChatPerson,
  ChatSendManyRequest,
  ChatSendManyResult,
  ChatSendRequest,
  ChatThread,
  ChatWaitingCount,
  MyChat,
} from '@lg/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';
import { useApi, useOptionalApi } from './deps.js';
import { uploadFile } from './upload.js';

/** Xabarlar (ADR 0012): roʻyxat 10 s, ochiq suhbat 8 s da yangilanadi . */
const KEY = ['chat'] as const;
const LIST_MS = 10_000;
const THREAD_MS = 8_000;

/** Xabarlar roʻyxati (T-561): botga kirgan har kim. */
export function useChatInbox() {
  const api = useApi();
  return useQuery({
    queryKey: [...KEY, 'inbox'],
    queryFn: () => api.request<ChatInbox>('/chat/inbox'),
    refetchInterval: LIST_MS,
  });
}

/** «Bugun» va menyu belgisi uchun. `enabled` — ruxsati borlarga. */
export function useChatWaiting(enabled: boolean) {
  const api = useApi();
  return useQuery({
    queryKey: [...KEY, 'waiting'],
    enabled,
    queryFn: async () => (await api.request<ChatWaitingCount>('/chat/waiting-count')).waitingCount,
    refetchInterval: LIST_MS,
  });
}

export function useChatThread(userId: string) {
  const api = useApi();
  return useQuery({
    queryKey: [...KEY, 'thread', userId],
    queryFn: () => api.request<ChatThread>(`/chat/threads/${userId}`),
    refetchInterval: THREAD_MS,
  });
}

const post = (body: object) => ({ method: 'POST' as const, body });

export function useChatActions(userId: string) {
  const api = useApi();
  const qc = useQueryClient();
  const reply = async (body: ChatSendRequest) => {
    const thread = await api.request<ChatThread>(`/chat/threads/${userId}/messages`, post(body));
    qc.setQueryData([...KEY, 'thread', userId], thread);
    void qc.invalidateQueries({ queryKey: [...KEY, 'inbox'] });
    void qc.invalidateQueries({ queryKey: [...KEY, 'waiting'] });
  };
  const handled = useMutation({
    mutationFn: () => api.request(`/chat/threads/${userId}/handled`, post({})),
    onSettled: () => qc.invalidateQueries({ queryKey: KEY }),
  });
  return { reply, handled };
}

/** «Bir nechtasini tanlash»: tanlanganlarning har biriga alohida xabar. */
export function useSendMany() {
  const api = useApi();
  const qc = useQueryClient();
  return async (body: ChatSendManyRequest): Promise<ChatSendManyResult> => {
    const res = await api.request<ChatSendManyResult>('/chat/messages', post(body));
    void qc.invalidateQueries({ queryKey: KEY });
    return res;
  };
}

/** 📎: rasm yoki PDF; natija — fayl ID'si. */
export function useChatUpload() {
  const api = useApi();
  return async (file: File, onPart: (percent: number) => void): Promise<string> =>
    (await uploadFile(api, 'chat', file, onPart)).id;
}

const SEARCH_WAIT_MS = 250;
const NOBODY: ReadonlySet<string> = new Set();

/** Telefon raqami boʻyicha serverdan qidiruv (ism va guruh roʻyxatning oʻzidan topiladi). */
export function useChatSearch(raw: string): { found: ReadonlySet<string>; loading: boolean } {
  const api = useApi();
  const wanted = raw.trim().slice(0, 100);
  const [term, setTerm] = useState(wanted);
  useEffect(() => {
    const id = setTimeout(() => setTerm(wanted), SEARCH_WAIT_MS);
    return () => clearTimeout(id);
  }, [wanted]);
  const on = wanted.length >= 2;
  const q = useQuery({
    queryKey: [...KEY, 'people', term],
    enabled: on && term.length >= 2,
    queryFn: () => api.request<ChatPerson[]>(`/chat/people?q=${encodeURIComponent(term)}`),
  });
  const found = useMemo(() => (q.data ? new Set(q.data.map((x) => x.userId)) : NOBODY), [q.data]);
  return { found: on ? found : NOBODY, loading: on && (term !== wanted || q.isFetching) };
}

/** Ota-ona/oʻquvchining oʻz yozishmasi (MG-12, M-STU-05). */
export function useMyChat() {
  const api = useApi();
  return useQuery({
    queryKey: [...KEY, 'me'],
    queryFn: () => api.request<MyChat>('/chat/me'),
    refetchInterval: THREAD_MS * 2,
  });
}

export function useMyChatSend() {
  const api = useApi();
  const qc = useQueryClient();
  return async (body: ChatSendRequest): Promise<void> => {
    const chat = await api.request<MyChat>('/chat/me/messages', post(body));
    qc.setQueryData([...KEY, 'me'], chat);
  };
}

/** Yuklangan media havolalari (sessiya davomida; xabar oʻzgarmaydi — qayta yuklanmaydi). */
const mediaCache = new Map<string, string>();

/** Xabardagi rasm/ovoz: token bilan yuklanib, vaqtinchalik `blob:` havola . */
export function useChatMedia(
  id: string,
  enabled: boolean,
): { url: string | null; loading: boolean } {
  const api = useOptionalApi();
  const on = enabled && api !== null;
  const [url, setUrl] = useState<string | null>(() => mediaCache.get(id) ?? null);
  const [loading, setLoading] = useState(on && !mediaCache.has(id));
  useEffect(() => {
    if (!on || mediaCache.has(id)) return;
    let live = true;
    void api
      ?.blob(`/chat/media/${id}`)
      .then((b) => {
        const made = URL.createObjectURL(b);
        mediaCache.set(id, made);
        if (live) setUrl(made);
      })
      .catch(() => undefined)
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [api, id, on]);
  return { url, loading };
}

/** Video va fayl: bosilganda yuklab, yangi oynada ochish. */
export function useOpenChatMedia() {
  const api = useOptionalApi();
  return (id: string, onFail: () => void) =>
    void api
      ?.blob(`/chat/media/${id}`)
      .then((b) => window.open(URL.createObjectURL(b), '_blank'))
      .catch(onFail);
}
