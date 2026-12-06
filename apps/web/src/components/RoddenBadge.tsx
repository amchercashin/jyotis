import {
  formatRoddenLabel,
  getRoddenKnowledgeId,
  getRoddenQuickTip,
  type FamousChartEntry,
} from '../data/famousCharts.ts';
import type { Locale } from '../i18n/terms.ts';
import { Term } from './Term.tsx';

interface RoddenBadgeProps {
  entry: FamousChartEntry;
  locale: Locale;
}

function extractSourceSentence(notes: string): string {
  const firstBreak = notes.search(/\.\s+/);
  const raw = firstBreak > 0 ? notes.slice(0, firstBreak + 1) : notes;
  return raw.replace(/^(Источник|Source):\s*/i, '').trim();
}

export function RoddenBadge({ entry, locale }: RoddenBadgeProps) {
  const tone =
    entry.reliability === 'verified'
      ? 'benefic'
      : entry.reliability === 'rectified'
        ? 'warn'
        : 'default';
  const tip = getRoddenQuickTip(entry.rodden, locale);
  const label = formatRoddenLabel(entry.rodden, locale);
  const sourceContext = extractSourceSentence(locale === 'ru' ? entry.notesRu : entry.notesEn);

  return (
    <Term
      id={getRoddenKnowledgeId(entry.rodden)}
      variant="badge"
      tone={tone}
      showBadgeIcon
      className={`rodden-badge rodden-${entry.reliability}`}
      contextNote={sourceContext}
      hoverTip={{
        title: tip.title,
        content: tip.body,
        delayMs: 140,
        width: 260,
      }}
      align="right"
      width={348}
    >
      {label}
    </Term>
  );
}
