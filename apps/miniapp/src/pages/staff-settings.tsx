import type { PaymentCard } from '@lg/contracts';
import { ForbiddenState, useHaptic } from '@lg/ui-tg';
import { useNavigate, useParams } from '@tanstack/react-router';
import { useState } from 'react';
import { useOpenFile } from '../data/open-file.js';
import { QueryView } from '../data/query-view.js';
import {
  type CardForm,
  emptyCard,
  sectionPatch,
  type Settings,
  SETTINGS_SECTIONS,
  type SettingsForm,
  type SettingsSection,
  type StartStep,
  toForm,
  useSaveSettings,
  useSettings,
  useStart,
  withCard,
  withoutCard,
  withPrimary,
} from '../data/staff-settings.js';
import { SettingsMenuView, type SettingsTarget } from '../screens/staff/settings-menu.js';
import { CardsView, CardView } from '../screens/staff/cards.js';
import { SettingsSectionView, StartView } from '../screens/staff/settings.js';
import { useMe } from '../session/session.js';
import { ErrorNotice } from './notice.js';
import { useFilePicker } from './use-file-picker.js';

/** Saqlash → muvaffaqiyatda `then`. */
function useSave(then: () => void) {
  const save = useSaveSettings();
  const haptic = useHaptic();
  const run = (body: object) =>
    save.mutate(body, {
      onSuccess: () => {
        haptic.success();
        then();
      },
      onError: () => haptic.error(),
    });
  return { save, run };
}

const MENU_PATHS: Partial<Record<SettingsTarget, string>> = {
  holidays: '/staff/holidays',
  archive: '/staff/archive',
  debtReset: '/staff/debt-reset',
};

/** MS-32 Sozlamalar (T-161, T-568). */
export function StaffSettingsPage() {
  const navigate = useNavigate();
  const settings = useSettings().data;
  return (
    <SettingsMenuView
      debtReset={useMe().permissions.includes('debt.write_off')}
      summary={
        settings && { cards: settings.paymentCards.length, center: settings.centerInfo.name }
      }
      onOpen={(x) => void navigate({ to: MENU_PATHS[x] ?? `/staff/settings/${x}` })}
    />
  );
}

function SectionForm({ settings, section }: { settings: Settings; section: SettingsSection }) {
  const navigate = useNavigate();
  const [form, setForm] = useState<SettingsForm>(() => toForm(settings));
  const logo = useFilePicker('center_logo');
  const openFile = useOpenFile();
  const { save, run } = useSave(() => void navigate({ to: '/staff/settings', replace: true }));
  const saved = settings.centerInfo.logoFileId;
  return (
    <>
      <ErrorNotice error={save.error ?? openFile.error} />
      {logo.input}
      <SettingsSectionView
        section={section}
        form={form}
        onForm={setForm}
        saving={save.isPending}
        onSave={() => {
          const body = sectionPatch(section, form, logo.fileId);
          if (body) run(body);
        }}
        logo={logo.state}
        onPickLogo={logo.open}
        onOpenLogo={saved ? () => openFile.mutate(saved) : undefined}
      />
    </>
  );
}

export function StaffSettingsSectionPage() {
  const params = useParams({ from: '/staff/settings/$section' });
  const navigate = useNavigate();
  const section = SETTINGS_SECTIONS.find((x) => x === params.section);
  const query = useSettings();
  if (!section) return <ForbiddenState onHome={() => void navigate({ to: '/staff/settings' })} />;
  return (
    <QueryView query={query}>
      {(settings) => <SectionForm key={section} settings={settings} section={section} />}
    </QueryView>
  );
}

const cardPath = '/staff/settings/cards/$id';

/** Bitta karta (yoki hali yoʻq) — roʻyxatsiz, toʻgʻridan-toʻgʻri karta sahifasi. */
export function StaffCardsPage() {
  const navigate = useNavigate();
  const open = (id: string) => void navigate({ to: cardPath, params: { id } });
  return (
    <QueryView query={useSettings()}>
      {({ paymentCards: cards }) => {
        const [only] = cards;
        if (cards.length > 1)
          return <CardsView cards={cards} onOpen={open} onAdd={() => open('new')} />;
        return (
          <CardEditor
            key={only?.id ?? 'new'}
            cards={cards}
            id={only?.id ?? 'new'}
            back="/staff/settings"
            onAddAnother={only && (() => open('new'))}
          />
        );
      }}
    </QueryView>
  );
}

function CardEditor(p: {
  cards: readonly PaymentCard[];
  id: string;
  /** Saqlangach qayerga. */
  back: '/staff/settings' | '/staff/settings/cards';
  onAddAnother?: (() => void) | undefined;
}) {
  const navigate = useNavigate();
  const saved = p.cards.find((x) => x.id === p.id) ?? null;
  const [form, setForm] = useState<CardForm>(saved ?? emptyCard);
  const { save, run } = useSave(() => void navigate({ to: p.back, replace: true }));
  const put = (paymentCards: PaymentCard[]) => run({ paymentCards });
  return (
    <>
      <ErrorNotice error={save.error} />
      <CardView
        form={form}
        saved={saved}
        saving={save.isPending}
        onForm={setForm}
        onSave={() => put(withCard(p.cards, saved?.id ?? crypto.randomUUID(), form))}
        onPrimary={() => put(withPrimary(p.cards, p.id))}
        onRemove={() => put(withoutCard(p.cards, p.id))}
        onAddAnother={p.onAddAnother}
      />
    </>
  );
}

export function StaffCardPage() {
  const { id } = useParams({ from: cardPath });
  return (
    <QueryView query={useSettings()}>
      {(x) => <CardEditor cards={x.paymentCards} id={id} back="/staff/settings/cards" />}
    </QueryView>
  );
}

const STEP_PATHS: Record<StartStep, string> = {
  center: '/staff/settings/center',
  cards: '/staff/settings/cards',
  courses: '/staff/courses',
  rooms: '/staff/rooms',
  teachers: '/staff/people',
  groups: '/staff/groups',
  students: '/staff/new',
};

/** MS-32c Boshlash ustasi. */
export function StaffStartPage() {
  const navigate = useNavigate();
  return (
    <QueryView query={useStart()}>
      {(state) => <StartView state={state} onStep={(x) => void navigate({ to: STEP_PATHS[x] })} />}
    </QueryView>
  );
}
