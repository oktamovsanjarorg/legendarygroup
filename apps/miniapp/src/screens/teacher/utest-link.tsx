import { UTEST_CODE_PATTERN } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import { TextField, useClosingConfirmation, useMainButton } from '@lg/ui-tg';
import { useState } from 'react';

export interface UtestLinkInput {
  code: string;
  /** `YYYY-MM-DD`, Toshkent kuni — natija shu kunga yoziladi. */
  date: string;
}

interface Props {
  groupName: string;
  defaultDate: string;
  linking?: boolean;
  error?: string;
  onSubmit: (input: UtestLinkInput) => void;
}

/** Kod — utest alifbosi (lotin harf/raqam), bo'shliqsiz, katta harfga. */
export function parseUtestCode(raw: string): string | null {
  const code = raw.replace(/\s/g, '').toUpperCase();
  return UTEST_CODE_PATTERN.test(code) ? code : null;
}

/** MT-07b utest testini ulash (T-198, ADR 0010): kod + sana. */
export function UtestLinkView({ groupName, defaultDate, linking, error, onSubmit }: Props) {
  const [code, setCode] = useState('');
  const [date, setDate] = useState(defaultDate);
  const parsed = parseUtestCode(code);
  const validDate = /^\d{4}-\d{2}-\d{2}$/.test(date);
  useClosingConfirmation(code.length > 0);
  useMainButton({
    text: t.utest.submit,
    onClick: () => parsed && validDate && onSubmit({ code: parsed, date }),
    disabled: parsed === null || !validDate,
    loading: linking,
  });
  return (
    <main className="flex flex-col gap-4 p-2 pt-3">
      <header className="px-2">
        <h1 className="text-xl font-semibold text-text">{t.utest.linkTitle}</h1>
        <p className="text-sm text-text-muted">{groupName}</p>
      </header>
      <p className="px-2 text-sm text-text-muted">{t.utest.linkHint}</p>
      {error && (
        <p role="alert" className="mx-2 rounded-xl bg-danger-bg p-3 text-sm text-danger">
          {error}
        </p>
      )}
      <TextField
        label={t.utest.code}
        placeholder={t.utest.codePlaceholder}
        value={code}
        autoCapitalize="characters"
        autoComplete="off"
        maxLength={16}
        error={code.length >= 4 && parsed === null ? t.utest.codeError : null}
        onChange={(e) => setCode(e.target.value)}
      />
      <TextField
        label={t.testCreate.date}
        type="date"
        value={date}
        hint={t.utest.dateHint}
        onChange={(e) => setDate(e.target.value)}
      />
      <p className="px-2 text-sm text-text-muted">{t.utest.note}</p>
    </main>
  );
}
