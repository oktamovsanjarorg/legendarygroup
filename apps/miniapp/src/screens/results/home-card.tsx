import type { OverviewResponse } from '@lg/contracts';
import { resultsMessages as t } from '@lg/i18n';
import { KpiTile, ListItem, Section } from '@lg/ui-tg';
import { BarChart3 } from 'lucide-react';
import { attendanceTone, pctText, testTone } from '../../data/results-format.js';

const u = t.ui;

export interface ResultsHomeCardProps {
  /** Joriy oy jami; `undefined` — yuklanmoqda (yoki `failed`). */
  total: OverviewResponse['total'] | undefined;
  failed?: boolean;
  onOpen: () => void;
  onAttention: () => void;
}

type TilesProps = Pick<ResultsHomeCardProps, 'total' | 'onOpen' | 'onAttention'>;

function Tiles({ total, onOpen, onAttention }: TilesProps) {
  const values = total
    ? [pctText(total.attendancePct), pctText(total.testPct), total.attention]
    : ['…', '…', '…'];
  return (
    <div className="grid grid-cols-3 gap-2 desk:gap-3">
      <KpiTile
        label={t.kpi.attendance}
        value={values[0]}
        tone={attendanceTone(total?.attendancePct ?? null)}
        onClick={onOpen}
      />
      <KpiTile
        label={t.kpi.tests}
        value={values[1]}
        tone={testTone(total?.testPct ?? null)}
        onClick={onOpen}
      />
      <KpiTile
        label={t.kpi.attention}
        value={values[2]}
        tone={total && total.attention > 0 ? 'danger' : 'default'}
        onClick={onAttention}
      />
    </div>
  );
}

/**
 * Bosh sahifadagi «Oʻquvchilar natijasi» (T-227): shu oy uch raqam va «Natijalar»ga bitta bosish.
 * Raqamlar yuklanmasa ham havola qoladi — bosh sahifa shu blok sababli yiqilmaydi.
 */
export function ResultsHomeCard({ total, failed, onOpen, onAttention }: ResultsHomeCardProps) {
  return (
    <section className="flex flex-col gap-2" aria-busy={!total && !failed}>
      <h2 className="px-4 text-sm uppercase tracking-wide text-text-muted desk:px-0">
        {u.homeTitle}
      </h2>
      {!failed && <Tiles total={total} onOpen={onOpen} onAttention={onAttention} />}
      <Section>
        <ListItem
          before={<BarChart3 className="size-5" aria-hidden />}
          title={u.title}
          subtitle={failed ? u.homeFailed : u.homeHint}
          chevron
          onClick={onOpen}
        />
      </Section>
    </section>
  );
}
