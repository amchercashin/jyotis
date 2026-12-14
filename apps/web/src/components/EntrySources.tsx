import {
  BUNDLED_CHAPTERS,
  TREATISES,
  formatSourceRef,
  sourceRefToPediaRoute,
  type KnowledgeEntry,
  type PediaRoute,
} from '@jyotish/knowledge';
import { ExternalLink } from 'lucide-react';
import type { Locale } from '../i18n/terms.ts';

interface Props {
  entry: KnowledgeEntry;
  locale: Locale;
  navigate: (target: PediaRoute) => void;
  localAssets: readonly string[];
}

/** A traditional parallel, a cited rule and the method used by the app can be distinct. */
export function EntrySources({ entry, locale, navigate, localAssets }: Props) {
  const ru = locale === 'ru';
  const { sources, readings, standardRef } = entry;
  if (!sources.length && !readings?.length && !standardRef) return null;
  return (
    <section className="pedia-section-block">
      <div className="pedia-section-h">{ru ? 'Источники и методика' : 'Sources and method'}</div>
      <div className="pedia-sources-list">
        {standardRef && !readings?.length && (
          <span className="pedia-source-card is-static">{standardRef[locale]}</span>
        )}
        {readings?.map(({ url, title }) => (
          <a key={url} className="pedia-source-card" href={url} target="_blank" rel="noreferrer">
            <span className="pedia-source-card-top">
              <strong>{title[locale]}</strong>
              <ExternalLink size={14} aria-label={ru ? 'Внешняя ссылка' : 'External link'} />
            </span>
            <span className="pedia-source-card-meta">{new URL(url).hostname}</span>
          </a>
        ))}
        {sources.map((src, idx) => {
          const tr = TREATISES[src.treatiseId];
          const target = sourceRefToPediaRoute(src, entry.id);
          const local =
            !src.edition &&
            target.view === 'chapter' &&
            localAssets.includes(`local:${src.treatiseId}:${target.chapter}`);
          const action = src.edition
            ? ru
              ? 'Читать фрагмент →'
              : 'Read passage →'
            : local
              ? ru
                ? 'Открыть мой файл →'
                : 'Read my file →'
              : ru
                ? 'О трактате →'
                : 'About this work →';
          const note =
            src.note?.[locale] ??
            (src.contextOnly
              ? ru
                ? 'Связанный фрагмент. Часть пояснений дана по традиции толкования.'
                : 'Background reading. Some details come from interpretive tradition.'
              : null);
          return (
            <button
              key={`${src.treatiseId}-${idx}`}
              type="button"
              className="pedia-source-card"
              onClick={() =>
                navigate(
                  src.edition || local ? target : { view: 'treatise', treatiseId: src.treatiseId },
                )
              }
            >
              <span className="pedia-source-card-top">
                <strong>{formatSourceRef(src, locale)}</strong>
                <span className="pedia-source-jump-cta">{action}</span>
              </span>
              {note && <span className="pedia-source-note">{note}</span>}
              <span className="pedia-source-card-meta">
                {tr.fullName[locale]} · {src.edition ? 'Saṃskṛta Wikisource' : tr.edition}
                {!src.edition &&
                  (BUNDLED_CHAPTERS[src.treatiseId]
                    ? ru
                      ? ' · Нумерацию нужно сверить с изданием'
                      : ' · Check numbering against the edition'
                    : ru
                      ? ' · Библиографическая ссылка (текст не встроен)'
                      : ' · Bibliographic reference (text not bundled)')}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
