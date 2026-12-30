import { useEffect, useState } from 'react';

/** Klaviatura sahifaning pastidan necha piksel yopgani. */
function covered(): number {
  const v = window.visualViewport;
  if (!v) return 0;
  return Math.max(0, Math.round(document.documentElement.clientHeight - v.height - v.offsetTop));
}

/**
 * iPhone'da klaviatura sahifani qisqartirmaydi, ustini yopadi — pastdagi tugma koʻrinmay qolardi.
 * Android'da sahifaning oʻzi qisqaradi va qiymat 0 boʻladi.
 */
export function useKeyboardInset(on: boolean): number {
  const [inset, setInset] = useState(0);
  useEffect(() => {
    const v = window.visualViewport;
    if (!on || !v) return;
    const update = () => setInset(covered());
    update();
    v.addEventListener('resize', update);
    v.addEventListener('scroll', update);
    return () => {
      v.removeEventListener('resize', update);
      v.removeEventListener('scroll', update);
      setInset(0);
    };
  }, [on]);
  return inset;
}
