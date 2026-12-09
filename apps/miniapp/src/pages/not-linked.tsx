import type { BotJoinResult } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { errorText } from '@lg/ui-core';
import { supports, useHaptic, useWebApp } from '@lg/ui-tg';
import { useEffect, useState } from 'react';
import { useOnboard } from '../data/onboarding.js';
import { type OnboardPhase, OnboardingView } from '../screens/common/onboarding.js';
import { useSession } from '../session/session.js';

const c = t.onboarding;
const ENTERS: readonly BotJoinResult['result'][] = ['linked', 'already_linked', 'guardian_linked'];

/** Band holat va xato bilan amal (bitta joyda). */
function useRun() {
  const haptic = useHaptic();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      haptic.error();
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };
  return { run, busy, error, setError };
}

/** Qayta ochilganda: soʻrov kutilyapti — kutish ekrani; rad etilgan — sababi bilan. */
function useResumeRequest(
  status: ReturnType<typeof useOnboard>['status'],
  setPhase: (p: OnboardPhase) => void,
  setError: (e: string) => void,
) {
  const [once] = useState(() => status);
  useEffect(() => {
    void once()
      .then((s) => {
        if (s.status === 'pending_approval') setPhase('requested');
        if (s.status === 'rejected')
          setError(c.rejected.replace('{reason}', s.rejectReason ?? '—'));
      })
      .catch(() => undefined);
  }, [once, setPhase, setError]);
}

function useOnboardFlow() {
  const wa = useWebApp();
  const haptic = useHaptic();
  const { relink } = useSession();
  const onboard = useOnboard();
  const [phase, setPhase] = useState<OnboardPhase>('name');
  const [fullName, setFullName] = useState('');
  const [nameKnown, setNameKnown] = useState(false);
  const [phone, setPhone] = useState('');
  const canShare = supports(wa, 'requestContact') && typeof wa.requestContact === 'function';
  const { run, busy, error, setError } = useRun();
  useResumeRequest(onboard.status, setPhase, setError);

  const enter = async () => {
    const ok = await relink();
    if (ok) haptic.success();
    return ok;
  };
  const after = async (r: BotJoinResult) => {
    if (ENTERS.includes(r.result)) return void (await enter());
    if (r.result === 'in_use') return (setPhase('name'), setError(c.conflict));
    setNameKnown(true);
    setPhase('requested');
  };
  const askContact = () =>
    new Promise<string | null>((done) =>
      wa.requestContact?.((ok, r) => done(ok && r?.response ? r.response : null)),
    );
  // T-229: xodim/ota-ona — avvalgidek; aks holda oʻquvchi soʻrovi (ism bilan)
  const share = () =>
    run(async () => {
      const contact = await askContact();
      if (!contact) return setError(c.declined);
      setPhase('checking');
      const name = fullName.trim();
      const { result } = await onboard.contact(contact).finally(() => setPhase('name'));
      if (result === 'linked') return void (await enter());
      if (result === 'conflict') return setError(c.conflict);
      await after(await onboard.join(name, { contact }));
    });
  const sendTyped = () =>
    run(async () => after(await onboard.join(fullName.trim(), { phone: phone.trim() })));

  return {
    wa,
    phase,
    setPhase,
    fullName,
    setFullName,
    nameKnown,
    phone,
    setPhone,
    busy,
    error,
    setError,
    canShare,
    share,
    sendTyped,
    enter,
  };
}

/**
 * C-03 Birinchi kirish (Q-111, T-229): ism → raqam (Telegram oynasi) → server tanisa darhol
 * kiradi; aks holda soʻrov ustozga. «Men oʻquvchiman / kod» va ota-ona soʻrovi yoʻq (Q-131).
 */
export function NotLinkedPage() {
  const f = useOnboardFlow();
  return (
    <OnboardingView
      phase={f.phase}
      canShare={f.canShare}
      busy={f.busy}
      error={f.error}
      fullName={f.fullName}
      nameKnown={f.nameKnown}
      phone={f.phone}
      onFullName={f.setFullName}
      onPhone={f.setPhone}
      onShare={() => void f.share()}
      onTyped={() => (f.setError(null), f.setPhase('typed'))}
      onSendTyped={() => void f.sendTyped()}
      onBack={() => (f.setError(null), f.setPhase('requested'))}
      onRefresh={() => void f.enter().then((ok) => ok || f.setError(c.notYet))}
      onBot={() => f.wa.close()}
    />
  );
}
