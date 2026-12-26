import { CalendarX, ChevronRight } from 'lucide-react';

/** «Darsga kelolmayman» kirish joyi — bugungi holat kartasi tagida (FR-ATT-7). */
export function AbsenceButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex min-h-14 w-full items-center gap-3 rounded-2xl bg-bg px-4 py-3 text-left text-lg font-semibold text-link active:bg-surface-alt"
    >
      <CalendarX className="size-6 shrink-0" aria-hidden />
      <span className="min-w-0 flex-1">{label}</span>
      <ChevronRight className="size-5 shrink-0 text-text-muted" aria-hidden />
    </button>
  );
}
