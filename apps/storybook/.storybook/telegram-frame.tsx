import { applyTelegramTheme, TelegramProvider, WithActionBar } from '@lg/ui-tg';
import { createFakeWebApp, type FakeWebApp } from '@lg/ui-tg/testing';
import { type ReactNode, useEffect, useMemo, useState } from 'react';
import { tgTheme } from './telegram-themes.js';

/** Fake Telegram «Orqaga»si koʻrinib turibdimi (polling — faqat katalog uchun). */
function useBackVisible(wa: FakeWebApp) {
  const read = () => wa.BackButton.visible;
  const [back, set] = useState(read);
  useEffect(() => {
    const id = setInterval(() => set(read()), 150);
    return () => clearInterval(id);
  });
  return back;
}

function TopBar({ wa, back }: { wa: FakeWebApp; back: boolean }) {
  return (
    <div className="flex h-10 shrink-0 items-center gap-2 border-b border-border bg-surface px-3 text-sm text-text-muted">
      {back && (
        <button type="button" className="text-link" onClick={() => wa.BackButton.click()}>
          ‹ Orqaga
        </button>
      )}
      <span className="ml-auto">Telegram (fake)</span>
    </div>
  );
}

function Shell({ wa, children }: { wa: FakeWebApp; children: ReactNode }) {
  const back = useBackVisible(wa);
  return (
    <div className="mx-auto flex h-screen max-w-[420px] flex-col bg-surface">
      <TopBar wa={wa} back={back} />
      {/* "Webview": transform — ichidagi `fixed` (TabBar, sheet) shu maydonga nisbatan joylashadi. */}
      <div className="relative min-h-0 flex-1" style={{ transform: 'translateZ(0)' }}>
        <div className="h-full overflow-y-auto">
          <WithActionBar>{children}</WithActionBar>
        </div>
      </div>
    </div>
  );
}

/** `ui-tg` hikoyalari: fake WebApp + tanlangan Telegram temasi + sahifaning pastki tugmasi. */
export function TelegramFrame({ theme, children }: { theme: string; children: ReactNode }) {
  const t = tgTheme(theme);
  const wa = useMemo(() => createFakeWebApp({ colorScheme: t.scheme, themeParams: t.params }), [t]);
  useEffect(() => applyTelegramTheme(wa), [wa]);
  return (
    <TelegramProvider webApp={wa}>
      <Shell wa={wa}>{children}</Shell>
    </TelegramProvider>
  );
}
