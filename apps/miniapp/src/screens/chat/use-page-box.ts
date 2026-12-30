import { type RefObject, useLayoutEffect } from 'react';

/**
 * Telefonda suhbat koʻrinadigan maydonni toʻliq egallaydi, klaviatura ochilsa yozish joyi uning
 * ustida qoladi (iOS'da `100dvh` klaviaturani hisobga olmaydi). `anchor` — sahifa oqimidagi joyi:
 * tepadagi chiziqlar («Internet yoʻq», koʻrish rejimi) yopilmaydi.
 */
export function usePageBox(
  anchor: RefObject<HTMLElement | null>,
  box: RefObject<HTMLElement | null>,
): void {
  useLayoutEffect(() => {
    const vv = window.visualViewport;
    const sync = () => {
      const el = box.current;
      if (!el || !anchor.current) return;
      const seenTop = Math.max(0, vv?.offsetTop ?? 0);
      const seenH = vv?.height ?? window.innerHeight;
      const above = anchor.current.getBoundingClientRect().top + window.scrollY;
      const top = Math.max(seenTop, above);
      el.style.setProperty('--pg-top', `${top}px`);
      el.style.setProperty('--pg-h', `${seenTop + seenH - top}px`);
      // iOS sahifani surib yuborsa ham sarlavha Telegram tugmalari ostida qolmaydi.
      el.style.setProperty('--pg-pad', `max(0px, var(--lg-safe-top, 0px) - ${top - seenTop}px)`);
    };
    sync();
    // Chiziqlar qobiq (`AppLayout`) boshida paydo boʻladi va yoʻqoladi.
    const shell = anchor.current?.closest('[data-app-shell]');
    const bars = new MutationObserver(sync);
    if (shell) bars.observe(shell, { childList: true });
    vv?.addEventListener('resize', sync);
    vv?.addEventListener('scroll', sync);
    window.addEventListener('scroll', sync, { passive: true });
    return () => {
      bars.disconnect();
      vv?.removeEventListener('resize', sync);
      vv?.removeEventListener('scroll', sync);
      window.removeEventListener('scroll', sync);
    };
  }, [anchor, box]);
}
