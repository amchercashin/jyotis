import { useEffect, useRef } from 'react';
import './pwaInstallModal.css';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Share,
  Smartphone,
  SquarePlus,
  X,
} from 'lucide-react';
import { useFocusTrap } from '../hooks/useFocusTrap.ts';
import type { Locale } from '../i18n/terms.ts';
import type { Platform } from '../services/storageProtection.ts';

interface PwaInstallModalProps {
  open: boolean;
  onClose: () => void;
  platform: Platform;
  macSafari: boolean;
  canNativeInstall: boolean;
  ownChartsCount: number;
  locale: Locale;
  onNativeInstall: () => void;
  onExportBackup: () => void;
}

export function PwaInstallModal({
  open,
  onClose,
  platform,
  macSafari,
  canNativeInstall,
  ownChartsCount,
  locale,
  onNativeInstall,
  onExportBackup,
}: PwaInstallModalProps) {
  const ru = locale === 'ru';
  const dialogRef = useRef<HTMLDivElement>(null);

  useFocusTrap(dialogRef, open);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const isIos = platform === 'ios';

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={ru ? 'Установка приложения Jyotish' : 'Install Jyotish App'}
      onClick={onClose}
    >
      <div ref={dialogRef} className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
            <Smartphone size={16} color="var(--accent)" />
            <strong>
              {isIos
                ? ru
                  ? 'Добавьте Jyotish на экран «Домой»'
                  : 'Add Jyotish to Home Screen'
                : ru
                  ? 'Установите Jyotish как приложение (PWA)'
                  : 'Install Jyotish as an App (PWA)'}
            </strong>
          </div>
          <button
            type="button"
            className="btn btn-icon"
            onClick={onClose}
            aria-label={ru ? 'Закрыть' : 'Close'}
          >
            <X size={15} />
          </button>
        </div>

        <div className="modal-body">
          <p className="install-lead">
            {isIos
              ? ru
                ? 'В режиме приложения с экрана «Домой» Jyotish открывается на весь экран, работает полностью офлайн и не подпадает под 7-дневную автоочистку данных Safari.'
                : 'When launched from your Home Screen, Jyotish runs full-screen, works completely offline, and is exempt from Safari’s 7-day site data purge.'
              : ru
                ? 'Установленное PWA открывается как отдельное приложение, работает без интернета и помогает браузеру автоматически включить постоянную защиту сохранённых карт.'
                : 'Installing Jyotish as a PWA launches it like a native app, works offline, and helps the browser grant persistent storage for your saved charts.'}
          </p>

          {isIos && ownChartsCount > 0 && (
            <div className="install-ios-transfer">
              <div className="install-ios-transfer-head">
                <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: 1 }} />
                <strong>
                  {ru
                    ? 'Сначала сохраните бэкап, чтобы перенести карты'
                    : 'Download a backup first to move your charts'}
                </strong>
              </div>
              <p>
                {ru
                  ? 'На iPhone и iPad вкладка Safari и ярлык на экране «Домой» хранят данные раздельно. Скачайте JSON сейчас, затем откройте Jyotish с экрана «Домой» и нажмите «↑ Восст.» в Базе карт.'
                  : 'On iPhone and iPad, Safari tabs and Home Screen apps do not share local storage. Download a JSON backup now, then open Jyotish from the Home Screen and import it in Saved Charts.'}
              </p>
              <button
                type="button"
                className="btn btn-primary"
                style={{ marginTop: 6 }}
                onClick={onExportBackup}
              >
                <Download size={13.5} />
                <span>{ru ? 'Скачать JSON-бэкап сейчас' : 'Download JSON backup now'}</span>
              </button>
            </div>
          )}

          {isIos ? (
            <ol className="install-steps">
              <li>
                <span className="install-step-num">1</span>
                <div>
                  <strong>
                    {ru ? 'Нажмите «Поделиться» в панели Safari' : 'Tap Share in Safari'}
                  </strong>
                  <div className="install-step-sub">
                    <Share size={12.5} style={{ verticalAlign: '-2px', marginRight: 4 }} />
                    {ru
                      ? 'Значок квадрата со стрелкой вверх (или в меню «⋯» внизу экрана).'
                      : 'The square with an upward arrow in the toolbar (or inside the “⋯” menu).'}
                  </div>
                </div>
              </li>
              <li>
                <span className="install-step-num">2</span>
                <div>
                  <strong>
                    {ru ? 'Выберите «На экран „Домой“»' : 'Choose “Add to Home Screen”'}
                  </strong>
                  <div className="install-step-sub">
                    <SquarePlus size={12.5} style={{ verticalAlign: '-2px', marginRight: 4 }} />
                    {ru
                      ? 'Прокрутите меню вниз, если пункт не виден сразу.'
                      : 'Scroll down in the share sheet if it is not immediately visible.'}
                  </div>
                </div>
              </li>
              <li>
                <span className="install-step-num">3</span>
                <div>
                  <strong>
                    {ru
                      ? 'Нажмите «Добавить» и открывайте с новой иконки'
                      : 'Tap “Add” and launch from the new icon'}
                  </strong>
                  <div className="install-step-sub">
                    <CheckCircle2 size={12.5} style={{ verticalAlign: '-2px', marginRight: 4 }} />
                    {ownChartsCount > 0
                      ? ru
                        ? 'После первого открытия с иконки загрузите скачанный JSON-бэкап.'
                        : 'After opening from the Home Screen, import your downloaded JSON backup.'
                      : ru
                        ? 'Все дальнейшие карты сохраняйте уже внутри установленного приложения.'
                        : 'Save your charts inside the installed app going forward.'}
                  </div>
                </div>
              </li>
            </ol>
          ) : canNativeInstall ? (
            <div className="install-native-box">
              <p>
                {ru
                  ? 'Ваш браузер поддерживает установку в один клик — все уже сохранённые карты останутся на месте.'
                  : 'Your browser supports one-click installation — all your saved charts remain intact.'}
              </p>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  onNativeInstall();
                  onClose();
                }}
              >
                <Smartphone size={14} />
                <span>{ru ? 'Установить Jyotish' : 'Install Jyotish'}</span>
              </button>
            </div>
          ) : macSafari ? (
            <ol className="install-steps">
              <li>
                <span className="install-step-num">1</span>
                <div>
                  <strong>
                    {ru ? 'Откройте меню «Файл» в Safari' : 'Open the File menu in Safari'}
                  </strong>
                  <div className="install-step-sub">
                    {ru
                      ? 'В верхней строке macOS выберите Файл → «Добавить в Dock…».'
                      : 'In the macOS menu bar, choose File → “Add to Dock…”.'}
                  </div>
                </div>
              </li>
              <li>
                <span className="install-step-num">2</span>
                <div>
                  <strong>{ru ? 'Нажмите «Добавить»' : 'Click “Add”'}</strong>
                  <div className="install-step-sub">
                    {ru
                      ? 'Jyotish появится в Dock как отдельное офлайн-приложение.'
                      : 'Jyotish will appear in your Dock as a standalone offline app.'}
                  </div>
                </div>
              </li>
            </ol>
          ) : (
            <p className="install-step-sub" style={{ marginTop: 8 }}>
              {ru
                ? 'Чтобы установить приложение, откройте меню браузера и выберите «Установить приложение» / «Добавить на главный экран» или добавьте сайт в закладки.'
                : 'Open your browser menu and choose “Install app” / “Add to Home Screen”, or bookmark the site to help enable persistent storage.'}
            </p>
          )}
        </div>

        <div className="modal-foot">
          <span style={{ fontSize: 11.5, color: 'var(--muted)' }}>
            {ru
              ? 'Даже в PWA периодический JSON-бэкап страхует от потери устройства.'
              : 'Even in a PWA, a periodic JSON backup protects against device loss.'}
          </span>
          <button type="button" className="btn" onClick={onClose}>
            {ru ? 'Закрыть' : 'Close'}
          </button>
        </div>
      </div>
    </div>
  );
}
