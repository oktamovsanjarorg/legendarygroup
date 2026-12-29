import type { StudentDetail } from '@lg/contracts';
import { webMessages as t } from '@lg/i18n';
import { Badge, Button, Card, CardTitle } from '@lg/ui-web';
import { Unlink } from 'lucide-react';
import { FormError } from '../../components/panel-section.js';
import { useStudentCall } from './use-students.js';

const c = t.studentCard;

interface ViewProps {
  linked: boolean;
  canManage: boolean;
  busy: boolean;
  error: unknown;
  onUnlink: () => void;
}

/** W-06: oʻquvchining oʻz Telegrami — koʻrinish (Storybook ham shuni koʻrsatadi). */
export function StudentTelegramView(p: ViewProps) {
  return (
    <Card className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <CardTitle>{c.studentTelegram}</CardTitle>
        <Badge tone={p.linked ? 'success' : 'muted'}>{p.linked ? c.linked : c.notLinked}</Badge>
      </div>
      {p.canManage && p.linked && (
        <div>
          <Button variant="ghost" size="sm" loading={p.busy} onClick={p.onUnlink}>
            <Unlink className="size-4" aria-hidden />
            {c.unlinkTelegram}
          </Button>
        </div>
      )}
      <FormError error={p.error} />
    </Card>
  );
}

/** Notoʻgʻri hisob ulanib qolsa — uziladi (T-126, D6). */
export function StudentTelegramCard({ s, canManage }: { s: StudentDetail; canManage: boolean }) {
  const unlink = useStudentCall();
  const onUnlink = () => {
    if (!window.confirm(c.confirmUnlinkTelegram)) return;
    unlink.mutate({ path: `/students/${s.id}/telegram-unlink`, method: 'POST' });
  };
  return (
    <StudentTelegramView
      linked={s.telegramLinked}
      canManage={canManage}
      busy={unlink.isPending}
      error={unlink.error}
      onUnlink={onUnlink}
    />
  );
}
