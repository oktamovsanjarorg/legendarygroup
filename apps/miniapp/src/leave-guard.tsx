import { miniappMessages as t } from '@lg/i18n';
import { ActionSheet, isTypingField, useBottomState } from '@lg/ui-tg';
import { useEffect, useRef, useState } from 'react';

const m = t.bottomNav;
type Field = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
const isField = (x: EventTarget | null): x is Field =>
  x instanceof Element && isTypingField(x) && 'value' in x && x.getAttribute('type') !== 'search';

/**
 * Shu sahifada yozilgan, hali saqlanmagan maydon bormi. Fokusdagi birinchi qiymat bilan
 * solishtiriladi; saqlash soʻrovi ketsa — hozirgi qiymat «saqlangan» hisoblanadi. Sahifadan
 * ketgan maydon sanalmaydi.
 */
function useTypedFields(saving: boolean) {
  const first = useRef(new Map<Field, string>());
  useEffect(() => {
    const remember = (e: FocusEvent) => {
      const el = e.target;
      if (isField(el) && !first.current.has(el)) first.current.set(el, el.value);
    };
    document.addEventListener('focusin', remember, true);
    return () => document.removeEventListener('focusin', remember, true);
  }, []);
  useEffect(() => {
    if (saving) for (const el of first.current.keys()) first.current.set(el, el.value);
  }, [saving]);
  return () => {
    for (const el of first.current.keys()) if (!el.isConnected) first.current.delete(el);
    return [...first.current].some(([el, value]) => el.value !== value);
  };
}

/**
 * «Asosiy» yoki menyu bosilganda saqlanmagan maʼlumot boʻlsa — avval soʻraladi (T-565). Sahifaning
 * oʻzi aytadi (`useClosingConfirmation`); tugmali shaklda yozilgan maydonlar ham hisobga olinadi.
 */
export function useLeaveGuard() {
  const { main, unsaved } = useBottomState();
  const typed = useTypedFields(main?.loading ?? false);
  const [next, setNext] = useState<{ go: () => void } | null>(null);
  const leave = (go: () => void) => {
    if (unsaved || (main?.visible && typed())) setNext({ go });
    else go();
  };
  const sheet = (
    <ActionSheet
      open={next !== null}
      title={m.leaveTitle}
      cancelLabel={m.stay}
      onClose={() => setNext(null)}
      actions={[
        {
          label: m.leave,
          tone: 'danger',
          onSelect: () => {
            setNext(null);
            next?.go();
          },
        },
      ]}
    />
  );
  return { leave, sheet };
}
