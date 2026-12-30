import { miniappMessages as t } from '@lg/i18n';
import { errorText } from '@lg/ui-core';
import { ListItem, ToneIcon } from '@lg/ui-tg';
import { useNavigate } from '@tanstack/react-router';
import { Phone } from 'lucide-react';
import { useState } from 'react';
import { useCenterInfo } from '../data/guardian-actions.js';
import { CenterContactSheet } from '../screens/common/center-contact.js';

/** «Markaz bilan bogʻlanish» qatori (`Section` ichida) va uning oynasi. */
export function CenterContactRow({ student = false }: { student?: boolean }) {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const info = useCenterInfo(open);
  return (
    <>
      <ListItem
        before={<ToneIcon icon={Phone} tone="green" />}
        title={t.centerContact.title}
        chevron
        onClick={() => setOpen(true)}
      />
      {open && (
        <CenterContactSheet
          info={info.data}
          error={info.isError && !info.data ? errorText(info.error) : null}
          writeLabel={student ? t.studentPanel.actions.chat : t.centerContact.write}
          onWrite={() => void navigate({ to: '/chat' })}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}
