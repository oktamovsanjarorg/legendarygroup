import { miniappMessages as t } from '@lg/i18n';
import { ListItem, Section, ToneIcon } from '@lg/ui-tg';
import { helpFor, type HelpTask } from '../../data/staff-help.js';
import { Screen } from './form-kit.js';
import { STAFF_ICONS, toneOf } from './menu-icons.js';

/** MS-34 Qoʻllanma (T-627): eng kerakli ishlar; qator bosilsa — oʻsha sahifa ochiladi. */
export function HelpView(p: { permissions: readonly string[]; onOpen: (task: HelpTask) => void }) {
  return (
    <Screen title={t.staffMore.items.help} narrow>
      <Section>
        {helpFor(p.permissions).map((x) => (
          <ListItem
            key={x.key}
            before={<ToneIcon icon={STAFF_ICONS[x.key]} tone={toneOf(x.key)} />}
            title={t.staffMore.items[x.key]}
            subtitle={t.staffHelp.tasks[x.key]}
            chevron
            onClick={() => p.onOpen(x)}
          />
        ))}
      </Section>
    </Screen>
  );
}
