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

const ABBREV_END_RE =
  /(?:^|[\s(«"(])(?:[A-ZА-ЯЁ]|[A-ZА-ЯЁ]\.[A-ZА-ЯЁ]|г|р|н|св|им|см|ок|пр|стр|гл|ред|изд|д-ра|д-р|проф|ак|Dr|Mr|Mrs|Ms|St|Prof|Jr|Sr|Rev|No|Ch|Vol|pp|vs|ca|etc|al|approx)\.$/u;

export function extractSourceSentence(notes: string): string {
  const cleaned = notes.replace(/^(Источник|Source):\s*/i, '').trim();
  const re = /\.\s+/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(cleaned)) !== null) {
    const endIdx = match.index + 1;
    const prefix = cleaned.slice(0, endIdx);
    if (ABBREV_END_RE.test(prefix)) continue;
    return prefix.trim();
  }
  return cleaned;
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
