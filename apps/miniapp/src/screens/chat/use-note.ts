import { useEffect, useState } from 'react';

const SHOWN_MS = 4000;

/** Pastdagi qisqa xabar: oʻzi yoʻqoladi. */
export function useNote() {
  const [note, setNote] = useState<string | null>(null);
  useEffect(() => {
    if (!note) return;
    const id = setTimeout(() => setNote(null), SHOWN_MS);
    return () => clearTimeout(id);
  }, [note]);
  return [note, setNote] as const;
}
