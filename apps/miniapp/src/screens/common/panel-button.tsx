import { PrimaryButton, useMainButton } from '@lg/ui-tg';
import { createContext, type ReactNode, useContext } from 'react';

const OnPage = createContext(false);

/** Oyna mazmuni alohida sahifada ochilgan: tugmasi pastda, «Asosiy» yonida (T-565, 11-ux §4.1). */
export const PanelPage = ({ children }: { children: ReactNode }) => (
  <OnPage.Provider value={true}>{children}</OnPage.Provider>
);

interface Props {
  text: string;
  onClick: () => void;
  disabled?: boolean;
  loading?: boolean;
}

function BottomButton(p: Props) {
  useMainButton(p);
  return null;
}

/** Oynada ham, sahifada ham ochiladigan mazmunning asosiy tugmasi: oynada — mazmun ostida. */
export function PanelButton(p: Props) {
  if (useContext(OnPage)) return <BottomButton {...p} />;
  return (
    <PrimaryButton onClick={p.onClick} disabled={p.disabled || p.loading}>
      {p.text}
    </PrimaryButton>
  );
}
