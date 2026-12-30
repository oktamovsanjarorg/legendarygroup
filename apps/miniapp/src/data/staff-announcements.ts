import type {
  AnnouncementItem,
  AnnouncementPreviewResponse,
  AnnouncementRecipients,
  AnnouncementStats,
  AnnouncementTargetType,
} from '@lg/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useApi } from './deps.js';

const KEY = ['staff', 'announcements'] as const;

export interface AnnForm {
  targetType: AnnouncementTargetType;
  /** Kurs (`targetType: 'course'`) yoki yagona guruh. */
  targetId: string | null;
  /** Bir nechta guruh (`targetType: 'group'`). */
  groupIds: string[];
  recipients: AnnouncementRecipients;
  /** Filial va fan — «Hammasi»ni toraytiradi (`null` — filtrsiz). */
  place: string | null;
  subject: string | null;
  /** `datetime-local` qiymati (Toshkent); bo'sh — hozir yuboriladi. */
  scheduleAt: string;
  title: string;
  body: string;
}
export const emptyAnn: AnnForm = {
  targetType: 'all',
  targetId: null,
  groupIds: [],
  recipients: 'everyone',
  place: null,
  subject: null,
  scheduleAt: '',
  title: '',
  body: '',
};

export const needsTarget = (type: AnnouncementTargetType) => type === 'group' || type === 'course';
/** Auditoriya aniq (guruh/kurs tanlangan). */
export const annTargetReady = (f: AnnForm) =>
  f.targetType === 'group'
    ? f.groupIds.length > 0 || f.targetId !== null
    : !needsTarget(f.targetType) || f.targetId !== null;
/** Server chegaralari (contracts): sarlavha ≥ 3, matn ≥ 5 belgi. */
export const annReady = (f: AnnForm, count: number) =>
  annTargetReady(f) && count > 0 && f.title.trim().length >= 3 && f.body.trim().length >= 5;

/** `datetime-local` (Toshkent) → ISO; bo'sh — `null` (hozir). */
export const scheduleIso = (f: AnnForm): string | null =>
  f.scheduleAt ? `${f.scheduleAt}:00+05:00` : null;

/** Eng yaqin shanba 09:00 (bugun shanba bo'lsa — keyingisi); `today` — `YYYY-MM-DD` (Toshkent). */
export function nextSaturdayAt9(today: string): string {
  const d = new Date(`${today}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + ((6 - d.getUTCDay() + 7) % 7 || 7));
  return `${d.toISOString().slice(0, 10)}T09:00`;
}

/** Guruhlarda uchraydigan noyob qiymatlar (filial / fan filtrlari uchun). */
export const distinct = (values: readonly (string | null | undefined)[]): string[] =>
  [...new Set(values.filter((v): v is string => !!v))].sort((a, b) => a.localeCompare(b));

const groupIdsOf = (f: AnnForm): string[] =>
  f.targetType === 'group' ? (f.groupIds.length ? f.groupIds : f.targetId ? [f.targetId] : []) : [];

export function useAnnouncements(enabled = true) {
  const api = useApi();
  return useQuery({
    queryKey: [...KEY, 'list'],
    enabled,
    queryFn: async () =>
      (await api.request<{ items: AnnouncementItem[] }>('/announcements?limit=50')).items,
  });
}

export function useAnnouncementStats(id: string) {
  const api = useApi();
  return useQuery({
    queryKey: [...KEY, 'stats', id],
    queryFn: () => api.request<AnnouncementStats>(`/announcements/${id}/stats`),
  });
}

export function useAudience(f: AnnForm, enabled = true) {
  const api = useApi();
  const q = new URLSearchParams({ targetType: f.targetType, recipients: f.recipients });
  const groups = groupIdsOf(f);
  if (groups.length) q.set('groupIds', groups.join(','));
  else if (f.targetId) q.set('targetId', f.targetId);
  if (f.targetType === 'all' && f.place) q.set('place', f.place);
  if (f.targetType === 'all' && f.subject) q.set('subject', f.subject);
  return useQuery({
    queryKey: [...KEY, 'audience', q.toString()],
    queryFn: () => api.request<AnnouncementPreviewResponse>(`/announcements/preview?${q}`),
    enabled: enabled && annTargetReady(f),
  });
}

export function useSendStaffAnnouncement() {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (a: { form: AnnForm; fileId: string | null }) => {
      const f = a.form;
      const groups = groupIdsOf(f);
      return api.request<AnnouncementItem>('/announcements', {
        method: 'POST',
        body: {
          targetType: f.targetType,
          targetId: groups.length ? null : f.targetId,
          ...(groups.length ? { groupIds: groups } : {}),
          recipients: f.recipients,
          ...(f.targetType === 'all' && f.place ? { place: f.place } : {}),
          ...(f.targetType === 'all' && f.subject ? { subject: f.subject } : {}),
          scheduledAt: scheduleIso(f),
          title: f.title.trim(),
          body: f.body.trim(),
          fileId: a.fileId,
        },
      });
    },
    onSuccess: () => void qc.invalidateQueries({ queryKey: KEY }),
  });
}

export function useCancelScheduled() {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      api.request<AnnouncementItem>(`/announcements/${id}/cancel`, { method: 'POST' }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: KEY }),
  });
}
