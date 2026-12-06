import { resultsMessages as t } from '@lg/i18n';
import type { Kpi } from '../../common/export/export-doc.js';

/**
 * Bot kartochkasi (T-213, Bot API 10.3 `sendRichMessage`): sarlavha, davr, asosiy raqamlar
 * jadvali, PDF va Excel fayl bloklari, pastda markaz va vaqt. Fayllar `attach://f0`, `f1`.
 */
export interface CardInput {
  title: string;
  subtitle: string;
  kpis: readonly Kpi[];
  org: string;
  generatedAt: string;
  /** Tartib: `attach://f<i>`. */
  files: readonly { kind: 'pdf' | 'excel' }[];
}

const cell = (text: unknown, align: 'left' | 'right') => ({ text, align, valign: 'middle' });

export function richCard(c: CardInput): Record<string, unknown> {
  const blocks: Record<string, unknown>[] = [
    { type: 'heading', text: c.title, size: 2 },
    { type: 'paragraph', text: { type: 'italic', text: c.subtitle } },
  ];
  if (c.kpis.length > 0)
    blocks.push({
      type: 'table',
      is_bordered: true,
      is_striped: true,
      cells: c.kpis.map((k) => [
        cell(k.label, 'left'),
        cell({ type: 'bold', text: k.value }, 'right'),
      ]),
    });
  c.files.forEach((f, i) =>
    blocks.push({
      type: 'document',
      document: { type: 'document', media: `attach://f${i}` },
      caption: { text: t.card[f.kind] },
    }),
  );
  blocks.push({
    type: 'footer',
    text: t.card.footer.replace('{org}', c.org).replace('{date}', c.generatedAt),
  });
  return { blocks, skip_entity_detection: true };
}
