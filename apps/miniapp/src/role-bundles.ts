import type { RoleCode } from '@lg/contracts';
import { lazyRouteComponent } from '@tanstack/react-router';

/**
 * Kod rol bo'yicha bo'linadi (T-242): ochilishda faqat qobiq va shu rolning bosh sahifasi
 * yuklanadi, qolgan ekranlar — bosh sahifa ko'ringandan keyin fonda (`warmUp`), shuning uchun
 * keyingi bosishlar va offline davomat kutmaydi. Bitta ekran — bitta lazy komponent (kesh).
 */
function bundle<T extends Record<string, unknown>>(load: () => Promise<T>) {
  const cache = new Map<string, unknown>();
  return <K extends keyof T & string>(name: K): T[K] => {
    const found = cache.get(name) ?? lazyRouteComponent(load, name);
    cache.set(name, found);
    return found as T[K];
  };
}

const loadStaff = () => import('./bundles/staff.js');
const loadTeacher = () => import('./bundles/teacher.js');
const loadFamily = () => import('./bundles/family.js');
const loadResults = () => import('./bundles/results.js');
const loadChat = () => import('./bundles/chat.js');

export const staff = bundle(loadStaff);
export const teacher = bundle(loadTeacher);
export const family = bundle(loadFamily);
export const results = bundle(loadResults);
export const chat = bundle(loadChat);
const staffHome = bundle(() => import('./pages/staff.js'));

/** Rolning bosh sahifasi. */
export const HOME = {
  director: staffHome('StaffDashboardPage'),
  admin: staffHome('StaffDashboardPage'),
  teacher: teacher('TeacherTodayPage'),
  guardian: family('GuardianHomePage'),
  student: family('StudentTodayPage'),
} satisfies Record<RoleCode, () => React.JSX.Element>;

/** Bosh sahifa kodini oldindan yuklaydi — kirish so'rovi bilan parallel. Xato render'da ko'rinadi. */
export async function preloadHome(role: RoleCode): Promise<void> {
  await (HOME[role] as { preload?: () => Promise<void> }).preload?.();
}

const REST: Record<RoleCode, readonly (() => Promise<unknown>)[]> = {
  director: [loadStaff, loadResults, loadChat],
  admin: [loadStaff, loadResults, loadChat],
  teacher: [loadResults, loadChat],
  guardian: [loadResults, loadChat],
  student: [loadChat],
};

/** Rolning qolgan ekranlari — fonda. Yuklanmasa jim: ekran ochilganda qayta uriniladi. */
export function warmUp(role: RoleCode): void {
  for (const load of REST[role]) void load().catch(() => undefined);
}
