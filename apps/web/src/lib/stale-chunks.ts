/**
 * T-504: bo'limlar alohida bo'lak (router.tsx). Panel ochiq turganda deploy bo'lsa, eski bo'lak nomi serverda yo'q:
 * keyingi bo'lim ochilmay qoladi. Vite bu holatda `vite:preloadError` chiqaradi — sahifa bir marta qayta yuklanadi
 * (yangi index.html, yangi nomlar). 10 soniyalik cheklov: server rostdan ishlamasa, cheksiz aylanmaydi.
 */
const KEY = 'lg-stale-reload-at';
const WINDOW_MS = 10_000;

/** Qayta yuklash kerakmi: oxirgi urinishdan 10 s o'tgan bo'lsa — ha (va vaqtni yozadi). */
export function shouldReload(storage: Pick<Storage, 'getItem' | 'setItem'>, now: number): boolean {
  try {
    if (now - Number(storage.getItem(KEY) ?? 0) < WINDOW_MS) return false;
    storage.setItem(KEY, String(now));
    return true;
  } catch {
    // Saqlash yopiq: hisoblab bo'lmaydi — aylanib qolmaslik uchun qayta yuklamaymiz.
    return false;
  }
}

export function reloadOnStaleChunks(): void {
  window.addEventListener('vite:preloadError', (event) => {
    if (!shouldReload(sessionStorage, Date.now())) return;
    event.preventDefault();
    window.location.reload();
  });
}
