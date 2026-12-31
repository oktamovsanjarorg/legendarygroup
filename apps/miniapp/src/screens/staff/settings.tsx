import { formatMoney, miniappMessages as t } from '@lg/i18n';
import {
  type FilePickState,
  ListItem,
  RowField,
  Section,
  StatusChip,
  Switch,
  ToneIcon,
  useMainButton,
} from '@lg/ui-tg';
import { CalendarX, CircleHelp, FileImage, Image } from 'lucide-react';
import { BotInvite } from '../common/bot-invite.js';
import { type ReactNode, useId } from 'react';
import {
  sectionPatch,
  type SettingsForm,
  type SettingsSection,
  START_STEPS,
  type StartState,
  type StartStep,
} from '../../data/staff-settings.js';
import { Screen } from './form-kit.js';

const c = t.staffSettings;
const s = t.staffStart;

export interface SettingsSectionProps {
  section: SettingsSection;
  form: SettingsForm;
  onForm: (f: SettingsForm) => void;
  saving: boolean;
  onSave: () => void;
  logo: FilePickState;
  onPickLogo: () => void;
  /** Saqlangan logotip bor. */
  onOpenLogo?: () => void;
}

type TextKey = Exclude<keyof SettingsForm, 'penaltyOn' | 'perLesson'>;
type FormProps = Pick<SettingsSectionProps, 'form' | 'onForm'>;

/** Qisqa savol va oʻngida qiymati. */
function ValueRow(p: {
  label: string;
  hint: string;
  value: string;
  type?: 'time';
  suffix?: string;
  onChange: (v: string) => void;
}) {
  const id = useId();
  return (
    <li>
      <label htmlFor={id} className="flex min-h-16 cursor-text items-center gap-3 px-3.5 py-2">
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-base leading-snug font-semibold text-text">{p.label}</span>
          <span className="text-sm text-text-muted">{p.hint}</span>
        </span>
        <span className="flex min-h-12 shrink-0 items-center gap-1 rounded-xl border border-primary px-3 text-[17px] font-bold text-link focus-within:bg-primary/5">
          <input
            id={id}
            aria-label={p.label}
            type={p.type}
            inputMode={p.type ? undefined : 'numeric'}
            value={p.value}
            onChange={(e) => p.onChange(e.target.value)}
            className={`bg-transparent text-right font-bold outline-none ${p.type ? 'w-24 [&::-webkit-calendar-picker-indicator]:hidden' : 'w-[5.5ch] max-w-24'}`}
          />
          {p.suffix && <span aria-hidden>{p.suffix}</span>}
        </span>
      </label>
    </li>
  );
}

const row = (p: FormProps, k: TextKey) => ({
  value: p.form[k],
  onChange: (v: string) => p.onForm({ ...p.form, [k]: v }),
});

function CenterFields(p: SettingsSectionProps) {
  const field = (k: TextKey) => ({
    value: p.form[k],
    onChange: (e: { target: { value: string } }) => p.onForm({ ...p.form, [k]: e.target.value }),
  });
  const logo = p.logo;
  return (
    <>
      <Section footer={c.centerHint}>
        <RowField label={c.name} {...field('name')} />
        <RowField label={c.phone} type="tel" inputMode="tel" {...field('phone')} />
        <RowField label={c.address} {...field('address')} />
      </Section>
      <Section>
        <ListItem
          before={<ToneIcon icon={Image} tone="violet" />}
          title={c.logo}
          subtitle={
            logo.kind === 'uploading'
              ? t.staffKit.uploading
              : logo.kind === 'ready'
                ? logo.name
                : logo.kind === 'error'
                  ? logo.message
                  : c.logoHint
          }
          after={
            <span className="font-semibold text-link">
              {p.onOpenLogo || logo.kind === 'ready' ? c.replaceLogo : c.pickLogo}
            </span>
          }
          disabled={logo.kind === 'uploading'}
          onClick={p.onPickLogo}
        />
        {p.onOpenLogo && (
          <ListItem
            before={<ToneIcon icon={FileImage} tone="slate" />}
            title={c.openLogo}
            chevron
            onClick={p.onOpenLogo}
          />
        )}
      </Section>
    </>
  );
}

/** «4 ta dars qoldirsa → 20 000»: bepuldan bitta ortiq — jarima aynan bir darsniki (BR-8). */
function Example({ form }: Pick<FormProps, 'form'>) {
  const free = Number(form.threshold);
  if (!form.perLesson || !Number.isInteger(free) || free < 1) return null;
  return (
    <Section>
      <ListItem
        before={<ToneIcon icon={CircleHelp} tone="slate" />}
        title={c.example}
        subtitle={c.exampleHint.replace('{n}', String(free + 1))}
        after={
          <span className="text-base font-bold text-text">
            {formatMoney(form.perLesson, { withCurrency: false })}
          </span>
        }
      />
    </Section>
  );
}

function PenaltyFields(p: SettingsSectionProps) {
  const { form, onForm } = p;
  const money = form.perLesson === null ? '' : formatMoney(form.perLesson, { withCurrency: false });
  return (
    <>
      <Section>
        <ListItem
          before={<ToneIcon icon={CalendarX} tone="rose" />}
          title={c.penaltyOn}
          subtitle={form.penaltyOn ? c.on : c.off}
          after={
            <Switch
              on={form.penaltyOn}
              label={c.penaltyOn}
              onChange={(penaltyOn) => onForm({ ...form, penaltyOn })}
            />
          }
        />
      </Section>
      <Section>
        <ValueRow label={c.threshold} hint={c.thresholdHint} {...row(p, 'threshold')} />
        <ValueRow
          label={c.perLesson}
          hint={c.perLessonHint}
          value={money}
          onChange={(v) => {
            const d = v.replace(/\D/g, '').slice(0, 8);
            onForm({ ...form, perLesson: d === '' ? null : BigInt(d) });
          }}
        />
        <ValueRow label={c.late} hint={c.lateHint} {...row(p, 'late')} />
      </Section>
      {form.penaltyOn && <Example form={form} />}
      <p className="px-1 text-sm text-text-muted">{c.penaltyHint}</p>
    </>
  );
}

const FIELDS: Record<SettingsSection, (p: SettingsSectionProps) => ReactNode> = {
  center: CenterFields,
  penalty: PenaltyFields,
  billing: (p) => (
    <Section footer={c.billingHint}>
      <ValueRow label={c.dueDay} hint={c.dueDayHint} suffix="-kun" {...row(p, 'dueDay')} />
      <ValueRow label={c.discount} hint={c.discountHint} suffix="%" {...row(p, 'discount')} />
    </Section>
  ),
  times: (p) => (
    <>
      <Section>
        <ValueRow label={c.morning} hint={c.morningHint} type="time" {...row(p, 'morning')} />
        <ValueRow label={c.evening} hint={c.eveningHint} type="time" {...row(p, 'evening')} />
      </Section>
      <Section title={c.attendanceGroup}>
        <ValueRow
          label={c.attendance}
          hint={c.attendanceHint}
          suffix={c.minutes}
          {...row(p, 'attendance')}
        />
        <ValueRow
          label={c.absence}
          hint={c.absenceHint}
          suffix={c.minutes}
          {...row(p, 'absence')}
        />
      </Section>
    </>
  ),
};

/** MS-32a Boʻlim: qisqa savol va yonida qiymati → MainButton. */
export function SettingsSectionView(p: SettingsSectionProps) {
  useMainButton({
    text: c.save,
    // Logotip yuklanayotganda saqlansa — logotipsiz qolardi.
    disabled: sectionPatch(p.section, p.form) === null || p.logo.kind === 'uploading',
    loading: p.saving,
    onClick: p.onSave,
  });
  const Body = FIELDS[p.section];
  return (
    <Screen title={c.sections[p.section]} narrow>
      <Body {...p} />
    </Screen>
  );
}

/** MS-32c Boshlash ustasi (T-117): qadam holati haqiqiy maʼlumotdan, bosilsa — oʻsha ekran. */
export function StartView(p: { state: StartState; onStep: (x: StartStep) => void }) {
  const { done, botUrl } = p.state;
  const n = START_STEPS.filter((x) => done[x]).length;
  const progress = s.progress.replace('{n}', String(n)).replace('{m}', String(START_STEPS.length));
  return (
    <Screen title={s.title} subtitle={progress}>
      <Section>
        {START_STEPS.map((x, i) => (
          <ListItem
            key={x}
            title={`${i + 1}. ${s.steps[x]}`}
            after={
              <StatusChip tone={done[x] ? 'success' : 'warning'}>
                {done[x] ? s.done : s.todo}
              </StatusChip>
            }
            chevron
            onClick={() => p.onStep(x)}
          />
        ))}
      </Section>
      <p className="px-1 text-sm text-text-muted">{s.inviteHint}</p>
      <BotInvite url={botUrl} name={s.invite} kind="bot" />
    </Screen>
  );
}
