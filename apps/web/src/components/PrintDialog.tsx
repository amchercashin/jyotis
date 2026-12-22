import { Download, Share, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { type Locale, UI_TEXT } from '../i18n/terms.ts';
import type { ChartPdf } from '../utils/chartPdf.ts';
import './printDialog.css';

interface PrintDialogProps {
  title: string;
  locale: Locale;
  onClose: () => void;
}

function canShare(file: File) {
  try {
    return (
      typeof navigator.share === 'function' &&
      (!navigator.canShare || navigator.canShare({ files: [file] }))
    );
  } catch {
    return false;
  }
}

export function PrintDialog({ title, locale, onClose }: PrintDialogProps) {
  const ru = locale === 'ru';
  const dialog = useRef<HTMLDialogElement>(null);
  const [pdf, setPdf] = useState<ChartPdf & { url: string }>();
  const [failed, setFailed] = useState(false);
  const [shareFailed, setShareFailed] = useState(false);
  const [sharing, setSharing] = useState(false);

  useEffect(() => {
    const node = dialog.current!;
    node.showModal();
    return () => node.close();
  }, []);

  useEffect(() => {
    if (failed) return;
    const job = new AbortController();
    let url: string | undefined;
    void import('../utils/chartPdf.ts')
      .then(({ createChartPdf }) => createChartPdf(title, job.signal))
      .then((result) => {
        if (job.signal.aborted) return;
        url = URL.createObjectURL(result.file);
        setPdf({ ...result, url });
      })
      .catch(() => {
        if (!job.signal.aborted) setFailed(true);
      });
    return () => {
      job.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [title, failed]);

  // iOS requires a fresh tap for Web Share. Never share during PDF generation.
  const share = async () => {
    if (!pdf || sharing) return;
    setSharing(true);
    try {
      await navigator.share({ files: [pdf.file] });
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) setShareFailed(true);
    } finally {
      setSharing(false);
    }
  };

  const offerShare = pdf && !shareFailed && canShare(pdf.file);
  return (
    <dialog
      className="print-dialog no-print"
      ref={dialog}
      aria-label={UI_TEXT[locale].railPrint}
      onCancel={onClose}
    >
      <div className="modal-head">
        <strong>{UI_TEXT[locale].railPrint}</strong>
        {pdf && <span>A4 · {ru ? `${pdf.pages} стр.` : `${pdf.pages} pages`}</span>}
        <button
          type="button"
          className="btn btn-icon"
          onClick={onClose}
          aria-label={ru ? 'Закрыть' : 'Close'}
        >
          <X size={17} />
        </button>
      </div>
      {pdf ? (
        <>
          <div className="modal-body">
            <div className="print-previews">
              {pdf.previews.map((src, index) => (
                <img alt="" key={index} src={src} />
              ))}
            </div>
            <p role="status">
              {offerShare
                ? ru
                  ? 'Нажмите «Поделиться» и выберите «Напечатать» внизу меню.'
                  : 'Tap Share, then scroll down and choose Print.'
                : ru
                  ? 'Скачайте PDF и откройте его в «Файлах». Нажмите «Поделиться» и выберите «Напечатать».'
                  : 'Download the PDF and open it in Files. Tap Share, then choose Print.'}
            </p>
          </div>
          <div className="modal-foot">
            <a
              className={offerShare ? 'btn' : 'btn btn-primary'}
              href={pdf.url}
              download={pdf.file.name}
            >
              <Download size={16} /> {ru ? 'Скачать PDF' : 'Download PDF'}
            </a>
            {offerShare && (
              <button type="button" className="btn btn-primary" onClick={share} disabled={sharing}>
                <Share size={16} /> {ru ? 'Поделиться' : 'Share'}
              </button>
            )}
          </div>
        </>
      ) : (
        <div className="modal-body" role="status">
          {failed ? (
            <>
              <p>{ru ? 'Не удалось подготовить листы A4.' : 'Could not prepare the A4 sheets.'}</p>
              <button type="button" className="btn" onClick={() => setFailed(false)}>
                {ru ? 'Повторить' : 'Retry'}
              </button>
            </>
          ) : ru ? (
            'Готовим листы A4…'
          ) : (
            'Preparing A4 sheets…'
          )}
        </div>
      )}
    </dialog>
  );
}
