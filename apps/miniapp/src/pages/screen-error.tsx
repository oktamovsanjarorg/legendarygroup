import { errorMessages } from '@lg/i18n';
import { ErrorState } from '@lg/ui-tg';

/** Ekran ochilmadi (kod bo'lagi yuklanmadi yoki kutilmagan xato): qayta urinish — ilovani yangilash. */
export function ScreenError() {
  return (
    <ErrorState
      message={errorMessages.INTERNAL_SERVER_ERROR}
      onRetry={() => window.location.reload()}
    />
  );
}
