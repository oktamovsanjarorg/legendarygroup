import { webMessages as t } from '@lg/i18n';
import { Card, PageHeader } from '@lg/ui-web';
import { Link } from '@tanstack/react-router';
import { useAuth } from '../../auth/auth.js';
import { NAV, visibleNav } from '../../layout/nav.js';

const LIMIT = 8;

/** Ruxsatdagi birinchi 8 ta ish; nomi — menyu bandidagi. */
export function helpFor(permissions: ReadonlySet<string>) {
  const nav = visibleNav(permissions, NAV);
  return t.help.tasks
    .flatMap((task) =>
      nav.filter((i) => i.to === task.to).map((i) => ({ ...task, label: i.label })),
    )
    .slice(0, LIMIT);
}

/** W-36 «Qoʻllanma» koʻrinishi: ish nomi, bitta gap va sahifani ochadigan tugma. */
export function HelpView({ permissions }: { permissions: ReadonlySet<string> }) {
  return (
    <>
      <PageHeader title={t.help.title} />
      <ul className="flex max-w-2xl flex-col gap-3">
        {helpFor(permissions).map((x) => (
          <li key={x.to}>
            <Card className="flex items-center justify-between gap-4 p-4">
              <div className="min-w-0">
                <h2 className="text-base font-medium text-text">{x.label}</h2>
                <p className="text-sm text-text-muted">{x.text}</p>
              </div>
              <Link
                to={x.to}
                aria-label={`${t.help.open}: ${x.label}`}
                className="shrink-0 rounded-md border border-border px-3 py-2 text-sm font-medium text-text hover:bg-surface-alt"
              >
                {t.help.open}
              </Link>
            </Card>
          </li>
        ))}
      </ul>
    </>
  );
}

/** W-36 sahifasi: har kirgan xodim uchun ochiq. */
export function HelpPage() {
  return <HelpView permissions={useAuth().permissions} />;
}
