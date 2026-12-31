import { ANNOUNCEMENT_RECIPIENTS, type AnnouncementRecipients } from '@lg/contracts';
import { miniappMessages as t } from '@lg/i18n';
import {
  Avatar,
  BottomSheet,
  CheckItem,
  ListItem,
  PillChoice,
  PrimaryButton,
  Section,
  Segmented,
  ToneIcon,
} from '@lg/ui-tg';
import { Users } from 'lucide-react';
import { useState } from 'react';
import type { AnnForm } from '../../data/staff-announcements.js';
import { useSheetBack } from '../../sheet-back.js';
import { PillSection } from './pick-kit.js';

const c = t.staffAnn;

export interface Option {
  id: string;
  name: string;
}

export interface WhoProps {
  form: AnnForm;
  groups: readonly Option[];
  courses: readonly Option[];
  /** Filial va fan (guruhlarda boʻlsa). */
  places?: readonly string[];
  subjects?: readonly string[];
  onForm: (f: AnnForm) => void;
}

/** «Kimga?» tugmachasi: «Filialga» va «Fanga» — «hammaga»ning toraytirilgani. */
type Audience = 'all' | 'group' | 'course' | 'place' | 'subject' | 'debtors';

const audienceOf = (f: AnnForm): Audience => {
  if (f.targetType !== 'all') return f.targetType;
  if (f.place !== null) return 'place';
  return f.subject !== null ? 'subject' : 'all';
};

const picked = (f: AnnForm): readonly string[] =>
  f.groupIds.length ? f.groupIds : f.targetId ? [f.targetId] : [];

function GroupSheet(p: WhoProps & { onClose: () => void }) {
  useSheetBack(p.onClose);
  const chosen = new Set(picked(p.form));
  const toggle = (id: string) => {
    const next = new Set(chosen);
    if (!next.delete(id)) next.add(id);
    p.onForm({ ...p.form, targetId: null, groupIds: [...next] });
  };
  return (
    <BottomSheet cards label={c.pickGroup} onClose={p.onClose}>
      <header className="flex items-center gap-3 px-1">
        <ToneIcon icon={Users} tone="indigo" />
        <span className="flex min-w-0 flex-col">
          <h2 className="text-lg font-bold text-text">{c.pickGroup}</h2>
          <span className="text-sm text-text-muted">{c.pickMany}</span>
        </span>
      </header>
      <div className="shrink-0">
        <Section>
          {p.groups.map((g) => (
            <CheckItem
              key={g.id}
              checked={chosen.has(g.id)}
              title={g.name}
              after={<Avatar name={g.name} size="sm" />}
              onToggle={() => toggle(g.id)}
            />
          ))}
        </Section>
      </div>
      <div className="sticky bottom-0 shrink-0 bg-surface pt-1">
        <PrimaryButton onClick={p.onClose}>
          {c.groupsDone.replace('{n}', String(chosen.size))}
        </PrimaryButton>
      </div>
    </BottomSheet>
  );
}

/** Tanlangan auditoriyaga qoʻshimcha savol: guruhlar, kurs, filial, fan. */
function Detail(p: WhoProps & { audience: Audience; onGroups: () => void }) {
  const { form, onForm, audience } = p;
  if (audience === 'group') {
    const names = p.groups.filter((g) => picked(form).includes(g.id)).map((g) => g.name);
    return (
      <Section>
        <ListItem
          before={<ToneIcon icon={Users} tone="indigo" />}
          title={names.join(', ') || c.pickGroup}
          chevron
          onClick={p.onGroups}
        />
      </Section>
    );
  }
  if (audience === 'course')
    return (
      <PillChoice
        label={c.pickCourse}
        value={form.targetId}
        options={p.courses.map((o) => ({ value: o.id, label: o.name }))}
        onChange={(targetId) => targetId !== null && onForm({ ...form, targetId })}
      />
    );
  if (audience === 'place')
    return (
      <>
        <PillSection
          title={c.placeFilter}
          value={form.place}
          options={(p.places ?? []).map((v) => ({ value: v, label: v }))}
          onChange={(place) => onForm({ ...form, place })}
        />
        {(p.subjects ?? []).length > 0 && (
          <PillSection
            title={c.subjectFilter}
            value={form.subject ?? ''}
            options={[
              { value: '', label: c.anyOption },
              ...(p.subjects ?? []).map((v) => ({ value: v, label: v })),
            ]}
            onChange={(v) => onForm({ ...form, subject: v || null })}
          />
        )}
      </>
    );
  if (audience === 'subject')
    return (
      <PillSection
        title={c.subjectFilter}
        value={form.subject}
        options={(p.subjects ?? []).map((v) => ({ value: v, label: v }))}
        onChange={(subject) => onForm({ ...form, subject })}
      />
    );
  return null;
}

/** Bitta «Kimga?» va ota-ona / oʻquvchi / ikkalasi. */
export function Who(p: WhoProps) {
  const { form, onForm } = p;
  const [sheet, setSheet] = useState(false);
  const audience = audienceOf(form);
  const has: Record<Audience, boolean> = {
    all: true,
    group: true,
    course: p.courses.length > 0,
    place: (p.places ?? []).length > 0,
    subject: (p.subjects ?? []).length > 0,
    debtors: true,
  };
  const order: Audience[] = ['all', 'group', 'course', 'place', 'subject', 'debtors'];
  const choose = (next: Audience) => {
    const targetType = next === 'place' || next === 'subject' ? 'all' : next;
    onForm({
      ...form,
      targetType,
      targetId: null,
      groupIds: [],
      place: next === 'place' ? (p.places?.[0] ?? null) : null,
      subject: next === 'subject' ? (p.subjects?.[0] ?? null) : null,
    });
    if (next === 'group') setSheet(true);
  };
  return (
    <>
      <section className="flex flex-col gap-2">
        <PillSection
          title={c.audience}
          value={audience}
          options={order.filter((a) => has[a]).map((a) => ({ value: a, label: c.pills[a] }))}
          onChange={(a) => a !== audience && choose(a)}
        />
      </section>
      <Detail {...p} audience={audience} onGroups={() => setSheet(true)} />
      <Segmented<AnnouncementRecipients>
        label={c.recipientsTitle}
        value={form.recipients}
        options={ANNOUNCEMENT_RECIPIENTS.map((value) => ({
          value,
          label: c.recipientsOptions[value],
        }))}
        onChange={(recipients) => onForm({ ...form, recipients })}
      />
      {sheet && <GroupSheet {...p} onClose={() => setSheet(false)} />}
    </>
  );
}
