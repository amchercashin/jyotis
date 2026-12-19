// @vitest-environment happy-dom
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, it, vi, expect } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import { validateChapterDoc, validateCorpusManifest, type PediaRoute } from '@jyotish/knowledge';
import { JyotishpediaWorkspace } from '../src/components/JyotishpediaWorkspace.tsx';
import * as texts from '../src/services/treatiseTextLoader.ts';

function readAsset(name: string): unknown {
  return JSON.parse(
    readFileSync(
      resolve(dirname(fileURLToPath(import.meta.url)), '../../../packages/knowledge/texts', name),
      'utf8',
    ),
  );
}
const manifest = validateCorpusManifest(readAsset('manifest.json'));
const published = validateChapterDoc(readAsset('bphs/ch-11.json'));
const citation = { view: 'chapter', treatiseId: 'bphs', chapter: '11', verseRef: '11' } as const;
const local = { ...citation, edition: 'local' } as const;
const onCopyLink = vi.fn(),
  onNavigate = vi.fn();
const show = (route: PediaRoute) => (
  <JyotishpediaWorkspace
    route={route}
    onNavigate={onNavigate}
    onClose={vi.fn()}
    onCopyLink={onCopyLink}
    presentation="workspace"
    locale="ru"
    terminology="localized"
    readingMode="parallel"
    onChangeReadingMode={vi.fn()}
    sanskritScript="both"
    onChangeSanskritScript={vi.fn()}
    fontScale="md"
    onChangeFontScale={vi.fn()}
  />
);

afterEach(() => {
  cleanup();
  texts.resetTextLoaderCachesForTests();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe('chapter edition and load state', () => {
  it('loads the restored text, its scan and both translation layers through the manifest', async () => {
    vi.stubGlobal('fetch', async (url: string) =>
      Response.json(readAsset(url.split('/texts/')[1]!)),
    );
    vi.spyOn(texts, 'listLocalChapters').mockResolvedValue([]);
    render(show({ view: 'chapter', treatiseId: 'bphs', chapter: '35', verseRef: '38' }));
    expect(await screen.findByText(/^Рождённый при йоге Чхатра/)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Джха, 1952 · скан' }).getAttribute('href')).toContain(
      '/page/n216/mode/1up',
    );
    expect(screen.queryByText(/Викитека · оригинал/)).toBeNull();
    expect(screen.getByText(/Вариант ātapatre/)).toBeTruthy();
    const chapter = await texts.loadTreatiseChapter('bphs', '35', 'corpus');
    expect(chapter?.doc.passages[37]?.workingTranslation?.en).toContain('Chatra yoga');
  });

  it('rejects a stale chapter from a different edition even at the same path', async () => {
    const restored = validateChapterDoc(readAsset('bphs/ch-35.json'));
    vi.stubGlobal('fetch', async (url: string) =>
      Response.json(
        url.endsWith('manifest.json') ? manifest : { ...restored, edition: published.edition },
      ),
    );
    expect(await texts.loadTreatiseChapter('bphs', '35', 'corpus')).toBeNull();
  });

  it('keeps a cited passage on its published numbering and labels links to an imported edition', async () => {
    vi.spyOn(texts, 'loadCorpusManifest').mockResolvedValue(manifest);
    vi.spyOn(texts, 'listLocalChapters').mockResolvedValue([
      {
        source: 'local',
        assetPath: 'local:bphs:11',
        chapter: '11',
        title: published.title,
        updatedAt: '',
        verseCount: 1,
      },
    ]);
    const load = vi
      .spyOn(texts, 'loadTreatiseChapter')
      .mockImplementation(async (_tr, _ch, edition) =>
        edition === 'corpus'
          ? { doc: published, source: 'corpus' }
          : {
              doc: { ...published, edition: 'Личный текст', passages: [published.passages[0]!] },
              source: 'local',
            },
      );
    const { rerender } = render(show(citation));
    expect(screen.getByText('Загрузка текста главы…')).toBeTruthy();
    expect(screen.queryByText('R. Santhanam (1984)')).toBeNull();
    expect(await screen.findByText(/^По дому Вьомы судят/)).toBeTruthy();
    expect(
      screen.getAllByText('Рабочий перевод с санскрита · без внешней рецензии').length,
    ).toBeGreaterThan(0);
    expect(load).toHaveBeenCalledWith('bphs', '11', 'corpus');
    fireEvent.click(screen.getByRole('button', { name: 'Открыть мой файл' }));
    expect(onNavigate).toHaveBeenCalledWith({
      view: 'chapter',
      treatiseId: 'bphs',
      chapter: '11',
      edition: 'local',
    });
    rerender(show(local));
    expect(screen.queryByText(/^По дому Вьомы судят/)).toBeNull();
    expect(await screen.findByText('Личный текст')).toBeTruthy();
    expect(screen.getByText('В этой редакции такого номера нет')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Скопировать ссылку на раздел' }));
    expect(onCopyLink).toHaveBeenCalledWith(local);
    fireEvent.click(screen.getByRole('button', { name: 'Открыть издание приложения' }));
    expect(onNavigate).toHaveBeenCalledWith({
      view: 'chapter',
      treatiseId: 'bphs',
      chapter: '11',
      edition: 'corpus',
    });
  });
  it('isolates Muhurta citations from private files and stale verse numbers', async () => {
    const doc = validateChapterDoc(readAsset('muhurta_chintamani/ch-1.json'));
    vi.spyOn(texts, 'loadCorpusManifest').mockResolvedValue(manifest);
    vi.spyOn(texts, 'listLocalChapters').mockResolvedValue([]);
    const load = vi
      .spyOn(texts, 'loadTreatiseChapter')
      .mockResolvedValue({ doc, source: 'corpus' });
    const target = { view: 'chapter', treatiseId: 'muhurta_chintamani', chapter: '1' } as const;
    const { container, rerender } = render(show({ ...target, verseRef: '3-4' }));
    expect(await screen.findByText(/^Перечисляются божества/)).toBeTruthy();
    expect(load).toHaveBeenCalledWith('muhurta_chintamani', '1', 'corpus');
    expect(container.querySelectorAll('.pedia-passage.is-target')).toHaveLength(2);
    rerender(show({ ...target, verseRef: '10-15', highlightTermId: 'panchanga.tithi' }));
    expect(await screen.findByText(/^Ссылка относится к другой нумерации/)).toBeTruthy();
    expect(container.querySelectorAll('.pedia-passage.is-target')).toHaveLength(0);
  });
  it('does not substitute a numbered public verse for a missing local file and retries network failures', async () => {
    let successful = false;
    const network = vi.fn(async (url: string) => {
      if (url.endsWith('manifest.json')) return new Response(JSON.stringify(manifest));
      return successful
        ? new Response(JSON.stringify(published))
        : new Response(null, { status: 503 });
    });
    vi.stubGlobal('fetch', network);
    const { rerender } = render(show(local));
    expect(await screen.findByText('В этом браузере нет файла по ссылке')).toBeTruthy();
    expect(screen.queryByText(/Термины и йоги, ссылающиеся/)).toBeNull();
    expect(network).toHaveBeenCalledTimes(1);
    rerender(show(citation));
    expect(await screen.findByText('Загрузить ещё раз')).toBeTruthy();
    successful = true;
    fireEvent.click(screen.getByText('Загрузить ещё раз'));
    expect(await screen.findByText(/^По дому Вьомы судят/)).toBeTruthy();
    expect(network).toHaveBeenCalledTimes(3);
  });
});
