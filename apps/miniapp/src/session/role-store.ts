import { ROLES, type RoleCode } from '@lg/contracts';
import { supports, type WebApp } from '@lg/ui-tg';

const KEY = 'lg_role';

export interface RoleStore {
  get(): Promise<RoleCode | undefined>;
  set(role: RoleCode): Promise<void>;
  clear(): Promise<void>;
}

const isRole = (v: string | undefined): v is RoleCode =>
  v !== undefined && (ROLES as readonly string[]).includes(v);

/** localStorage (Telegram WebView'da ishlamasligi mumkin) — xato bo'lsa jim. */
const local = {
  get: (): string | undefined => {
    try {
      return localStorage.getItem(KEY) ?? undefined;
    } catch {
      return undefined;
    }
  },
  set: (v: string | null): void => {
    try {
      if (v === null) localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, v);
    } catch {
      /* saqlanmasa — CloudStorage bor */
    }
  },
};

/**
 * Tanlangan rol (C-02 "eslab qolinadi"). Avval shu qurilmaning localStorage'i — darhol, tarmoqsiz:
 * kirish so'rovi uni kutmaydi va `public/boot.js` ham shu kalit bilan kirishni oldindan
 * boshlaydi. Yo'q bo'lsa — Telegram CloudStorage (barcha qurilmalarda bir xil; borib-kelish
 * Telegram serverigacha, shuning uchun faqat zaxira). 6.9 dan eski klientda — faqat localStorage.
 * Bu faqat qulaylik: rol har safar server tomonida tekshiriladi.
 */
export function cloudRoleStore(wa: WebApp): RoleStore {
  const cs = supports(wa, 'cloudStorage') ? wa.CloudStorage : null;
  return {
    get: () => {
      const saved = local.get();
      if (isRole(saved)) return Promise.resolve(saved);
      return new Promise((resolve) => {
        if (!cs) return resolve(undefined);
        cs.getItem(KEY, (err, value) => {
          const role = !err && isRole(value) ? value : undefined;
          // Keyingi ochilishda CloudStorage kutilmasin.
          if (role) local.set(role);
          resolve(role);
        });
      });
    },
    set: (role) => {
      local.set(role);
      return new Promise((resolve) => (cs ? cs.setItem(KEY, role, () => resolve()) : resolve()));
    },
    clear: () => {
      local.set(null);
      return new Promise((resolve) => (cs ? cs.removeItem(KEY, () => resolve()) : resolve()));
    },
  };
}
