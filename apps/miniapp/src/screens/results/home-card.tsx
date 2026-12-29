import type { OverviewResponse } from '@lg/contracts';
import { miniappMessages, resultsMessages as t } from '@lg/i18n';
import { ListItem, RingRow, Section, SectionTitle } from '@lg/ui-tg';
import { BarChart3 } from 'lucide-react';
import { attendanceTone, pctText, testTone } from '../../data/results-format.js';

const u = t.ui;

export interface ResultsHomeCardProps {
  /** Joriy oy jami; `undefined` — yuklanmoqda (yoki `failed`). */
  total: OverviewResponse['total'] | undefined;
  failed?: boolean;
  onOpen: () => void;
  /** Berilmasa — uchinchi halqa yoʻq: soni «Eʼtibor kerak»da turibdi (ustoz, T-557). */
  onAttention?: () => void;
}

type RingsProps = Pick<ResultsHomeCardProps, 'total' | 'onOpen' | 'onAttention'>;

const LOADING = { attendancePct: null, testPct: null, attention: 0 };

function Rings({ total, onOpen, onAttention }: RingsProps) {
  const { attendancePct, testPct, attention } = total ?? LOADING;
  const text = (value: string) => (total ? value : '…');
  return (
    <RingRow
      items={[
        {
          label: t.kpi.attendance,
          text: text(pctText(attendancePct)),
          percent: attendancePct,
          tone: attendanceTone(attendancePct),
          onClick: onOpen,
        },
        {
          label: t.kpi.tests,
          text: text(pctText(testPct)),
          percent: testPct,
          tone: testTone(testPct),
          onClick: onOpen,
        },
        ...(onAttention
          ? [
              {
                label: t.kpi.attention,
                text: text(String(attention)),
                tone: attention > 0 ? ('danger' as const) : ('default' as const),
                onClick: onAttention,
              },
            ]
          : []),
      ]}
    />
  );
}

/**
 * Bosh sahifadagi «Oʻquvchilar natijasi» (T-227): shu oy uch halqa va «Natijalar»ga bitta bosish.
 * Ustozda — ikki halqa, havolasi tezkor tugmada. Raqamlar yuklanmasa ham havola qoladi — bosh sahifa shu blok sababli yiqilmaydi.
 */
export function ResultsHomeCard({ total, failed, onOpen, onAttention }: ResultsHomeCardProps) {
  return (
    <section className="flex flex-col gap-2" aria-busy={!total && !failed}>
      {onAttention ? (
        <SectionTitle action={failed ? undefined : { label: u.title, onClick: onOpen }}>
          {u.homeTitle}
        </SectionTitle>
      ) : (
        <SectionTitle>{miniappMessages.teacherHome.mine}</SectionTitle>
      )}
      {failed ? (
        <Section>
          <ListItem
            before={<BarChart3 className="size-5" aria-hidden />}
            title={u.title}
            subtitle={u.homeFailed}
            chevron
            onClick={onOpen}
          />
        </Section>
      ) : (
        <Rings total={total} onOpen={onOpen} onAttention={onAttention} />
      )}
    </section>
  );
}
