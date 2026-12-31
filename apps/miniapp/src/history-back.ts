import { type RouterHistory, useRouter } from '@tanstack/react-router';

/**
 * Oldingi BOSHQA sahifaga qaytadi. Saqlagandan keyin forma oʻrnida kartochkaning oʻzi turadi —
 * ketma-ket bir xil manzil bitta qadam. `false` — qaytadigan joy yoʻq (havoladan kirilgan).
 */
export function stepBack(history: RouterHistory): boolean {
  const here = history.location.href;
  while (history.canGoBack()) {
    history.back();
    if (history.location.href !== here) return true;
  }
  return false;
}

/** Oʻz manzili bor oyna yopilganda: kelgan sahifaga; havoladan kirilgan boʻlsa — `fallback`. */
export function useCloseBack(fallback: () => void): () => void {
  const router = useRouter();
  return () => {
    if (!stepBack(router.history)) fallback();
  };
}
