import type { RoleCode, StaffViewKind } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { useQueryClient } from '@tanstack/react-query';
import { createContext, type ReactNode, useCallback, useContext, useMemo, useState } from 'react';
import { useApi } from '../data/deps.js';

/**
 * Xodim o'quvchi yoki ota-ona panelini ko'rish rejimida ochadi (Sanjar, 2026-12-15 — skd va Ona
 * tilidagidek). Server tokeni o'zgarmaydi: ma'lumot xodimning o'z huquqi va scope'i bilan
 * olinadi (ustoz — faqat o'z guruhlari), har ochilish auditga yoziladi, yozish so'rovlari
 * klientda to'xtatiladi (`ApiClient.readOnly`). Telegram yopilguncha eslab qolinadi.
 */
export interface StaffView {
  view: StaffViewKind;
  studentId: string;
  name: string;
  /** O'quvchi kodi — ro'yxatdan topish uchun (`/students?q=`). */
  code: string;
}

interface StaffViewValue {
  current: StaffView | null;
  open: (v: StaffView) => Promise<void>;
  close: () => void;
}

const KEY = 'lg_staff_view';
export const VIEW_ROLES: ReadonlySet<RoleCode> = new Set(['director', 'admin', 'teacher']);

const StaffViewContext = createContext<StaffViewValue | null>(null);

function stored(): StaffView | null {
  try {
    const raw = globalThis.sessionStorage?.getItem(KEY);
    return raw ? (JSON.parse(raw) as StaffView) : null;
  } catch {
    return null;
  }
}

function persist(v: StaffView | null) {
  try {
    if (v) globalThis.sessionStorage?.setItem(KEY, JSON.stringify(v));
    else globalThis.sessionStorage?.removeItem(KEY);
  } catch {
    // Saqlab bo'lmasa — faqat shu ochilishda ishlaydi.
  }
}

/** `role` — haqiqiy (xodim) rol; xodim bo'lmasa rejim yo'q. */
export function StaffViewProvider({ role, children }: { role: RoleCode; children: ReactNode }) {
  const api = useApi();
  const qc = useQueryClient();
  const allowed = VIEW_ROLES.has(role);
  const [current, setCurrent] = useState<StaffView | null>(() => {
    const v = allowed ? stored() : null;
    api.readOnly = v ? t.staffView.readOnly : null;
    return v;
  });
  const open = useCallback(
    async (v: StaffView) => {
      api.readOnly = null;
      await api.request(`/students/${v.studentId}/staff-view`, {
        method: 'POST',
        body: { view: v.view },
      });
      api.readOnly = t.staffView.readOnly;
      persist(v);
      qc.clear();
      setCurrent(v);
    },
    [api, qc],
  );
  const close = useCallback(() => {
    api.readOnly = null;
    persist(null);
    qc.clear();
    setCurrent(null);
  }, [api, qc]);
  const value = useMemo(
    () => ({ current: allowed ? current : null, open, close }),
    [allowed, current, open, close],
  );
  return <StaffViewContext.Provider value={value}>{children}</StaffViewContext.Provider>;
}

/** Provayder yo'q (testlar, Storybook) — rejim yo'q. */
export function useStaffView(): StaffViewValue {
  return useContext(StaffViewContext) ?? NONE;
}

const NONE: StaffViewValue = {
  current: null,
  open: () => Promise.resolve(),
  close: () => undefined,
};
