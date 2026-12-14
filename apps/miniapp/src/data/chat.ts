import type {
  ChatListFilter,
  ChatPerson,
  ChatThread,
  ChatThreadList,
  ChatWaitingCount,
  MyChat,
} from '@lg/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useApi, useOptionalApi } from './deps.js';

/** Xabarlar (ADR 0012): roʻyxat 10 s, ochiq suhbat 8 s da yangilanadi (Sherzod modeli). */
const KEY = ['chat'] as const;
const LIST_MS = 10_000;
const THREAD_MS = 8_000;

export function useChatThreads(filter: ChatListFilter, q: string) {
  const api = useApi();
  const term = q.trim();
  return useQuery({
    queryKey: [...KEY, 'list', filter, term],
    queryFn: () =>
      api.request<ChatThreadList>(
        `/chat/threads?filter=${filter}${term ? `&q=${encodeURIComponent(term)}` : ''}`,
      ),
    refetchInterval: LIST_MS,
    placeholderData: (prev) => prev,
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

export function useChatActions(userId: string) {
  const api = useApi();
  const qc = useQueryClient();
  const reply = useMutation({
    mutationFn: (text: string) =>
      api.request<ChatThread>(`/chat/threads/${userId}/messages`, {
        method: 'POST',
        body: { text },
      }),
    onSuccess: (thread) => qc.setQueryData([...KEY, 'thread', userId], thread),
    onSettled: () => qc.invalidateQueries({ queryKey: [...KEY, 'list'] }),
  });
  const handled = useMutation({
    mutationFn: () => api.request(`/chat/threads/${userId}/handled`, { method: 'POST', body: {} }),
    onSettled: () => qc.invalidateQueries({ queryKey: KEY }),
  });
  return { reply, handled };
}

export function useChatPeople(q: string) {
  const api = useApi();
  const term = q.trim();
  return useQuery({
    queryKey: [...KEY, 'people', term],
    enabled: term.length >= 2,
    queryFn: () => api.request<ChatPerson[]>(`/chat/people?q=${encodeURIComponent(term)}`),
  });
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
  return useMutation({
    mutationFn: (text: string) =>
      api.request<MyChat>('/chat/me/messages', { method: 'POST', body: { text } }),
    onSuccess: (chat) => qc.setQueryData([...KEY, 'me'], chat),
  });
}

/** Yuklangan media havolalari (sessiya davomida; xabar oʻzgarmaydi — qayta yuklanmaydi). */
const mediaCache = new Map<string, string>();

/** Xabardagi rasm/ovoz: token bilan yuklanib, vaqtinchalik `blob:` havola (Sherzod kabi). */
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
  return (id: string) =>
    void api
      ?.blob(`/chat/media/${id}`)
      .then((b) => window.open(URL.createObjectURL(b), '_blank'))
      .catch(() => undefined);
}
