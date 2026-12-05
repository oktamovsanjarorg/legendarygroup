import { useWebApp } from '@lg/ui-tg';
import { useSendFeedback } from '../data/feedback.js';
import { FeedbackView } from '../screens/common/feedback.js';
import { useMe } from '../session/session.js';
import { ErrorNotice } from './notice.js';
import { useFilePicker } from './use-file-picker.js';

/** C-05 Fikr-mulohaza (T-118): har rol uchun (Ko'proq / Sozlamalar menyusidan). */
export function FeedbackPage() {
  const me = useMe();
  const wa = useWebApp();
  const send = useSendFeedback();
  const picker = useFilePicker('feedback_screenshot');
  const uploading = picker.state.kind === 'uploading';
  return (
    <>
      {picker.input}
      <ErrorNotice error={send.error} />
      {picker.state.kind === 'error' && (
        <p role="alert" className="mx-4 mt-3 rounded-xl bg-danger-bg p-3 text-sm text-danger">
          {picker.state.message}
        </p>
      )}
      <FeedbackView
        sending={send.isPending || uploading}
        sent={send.isSuccess}
        {...(picker.state.kind === 'ready' ? { screenshotName: picker.state.name } : {})}
        onAttach={picker.open}
        onSend={(text) =>
          !send.isPending &&
          !uploading &&
          send.mutate({
            text,
            fileId: picker.fileId,
            screen: 'C-05',
            role: me.activeRole,
            telegram: { version: wa.version, platform: wa.platform },
          })
        }
      />
    </>
  );
}
