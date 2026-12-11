import { miniappMessages as t } from '@lg/i18n';
import { HOME } from '../role-bundles.js';
import { useMe } from '../session/session.js';

/** Bosh sahifa: rolga mos boshlang'ich ekran va salomlashish (T-114, T-116, T-120). */
export function HomePage() {
  const me = useMe();
  const Home = HOME[me.activeRole];
  return (
    <div className="flex flex-col">
      <div className="sr-only">
        <h1>{t.home.greeting.replace('{name}', me.fullName)}</h1>
        <p>{t.home.intro}</p>
      </div>
      <Home />
    </div>
  );
}
