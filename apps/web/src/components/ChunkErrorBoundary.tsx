import { RefreshCw } from 'lucide-react';
import { Component, type ErrorInfo, type ReactNode } from 'react';
import type { Locale } from '../i18n/terms.ts';

interface ChunkErrorBoundaryProps {
  locale: Locale;
  onReloadApp: () => void;
  onDismiss?: () => void;
  /** Render inside a fixed modal backdrop so errors stay visible above 100dvh desktop studios */
  modal?: boolean;
  children: ReactNode;
}

interface ChunkErrorBoundaryState {
  hasError: boolean;
  isChunkError: boolean;
}

function looksLikeChunkError(err: Error): boolean {
  const msg = `${err.name ?? ''} ${err.message ?? ''}`.toLowerCase();
  return (
    msg.includes('chunk') ||
    msg.includes('dynamically imported module') ||
    msg.includes('failed to fetch') ||
    msg.includes('loading css') ||
    msg.includes('importing a module script failed')
  );
}

/**
 * Предохранитель вокруг code-split (lazy) модулей (Джйотишпедия, Настройки, Вимшоттари, ИИ, Печать).
 * Если в момент открытия модалки приложение уже обновилось на сервере и старый chunk-файл
 * больше недоступен, вместо падения всего интерфейса показываем аккуратную кнопку обновления —
 * сохранённые карты в IndexedDB при этом полностью в безопасности.
 */
export class ChunkErrorBoundary extends Component<
  ChunkErrorBoundaryProps,
  ChunkErrorBoundaryState
> {
  override state: ChunkErrorBoundaryState = { hasError: false, isChunkError: false };

  static getDerivedStateFromError(error: Error): ChunkErrorBoundaryState {
    return { hasError: true, isChunkError: looksLikeChunkError(error) };
  }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('[ChunkErrorBoundary]', error, info.componentStack);
  }

  override render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const ru = this.props.locale === 'ru';
    const isChunk = this.state.isChunkError;
    const card = (
      <div className="chunk-error-card" role="alert" onClick={(e) => e.stopPropagation()}>
        <div className="chunk-error-text">
          <strong>
            {isChunk
              ? ru
                ? 'Модуль не загрузился — вероятно, вышло обновление'
                : 'Module failed to load — an app update may be available'
              : ru
                ? 'В этом модуле произошла ошибка отображения'
                : 'This module encountered a rendering error'}
          </strong>
          <span>
            {isChunk
              ? ru
                ? 'Обновите приложение, чтобы подгрузить актуальную версию. Сохранённые карты не пострадают; несохранённые правки будут потеряны.'
                : 'Refresh the app to load the latest version. Saved charts are safe; unsaved edits will be lost.'
              : ru
                ? 'Закройте окно или обновите страницу — сохранённые карты в безопасности, несохранённые правки будут потеряны.'
                : 'Close this dialog or refresh the page — saved charts are safe; unsaved edits will be lost.'}
          </span>
        </div>
        <div className="chunk-error-actions">
          <button
            type="button"
            className="btn btn-primary"
            style={{ padding: '4px 10px', fontSize: 12 }}
            onClick={this.props.onReloadApp}
          >
            <RefreshCw size={13} />
            <span>{ru ? 'Обновить' : 'Refresh'}</span>
          </button>
          {this.props.onDismiss && (
            <button
              type="button"
              className="btn"
              style={{ padding: '4px 9px', fontSize: 12 }}
              onClick={() => {
                this.setState({ hasError: false, isChunkError: false });
                this.props.onDismiss?.();
              }}
            >
              {ru ? 'Закрыть' : 'Close'}
            </button>
          )}
        </div>
      </div>
    );

    if (this.props.modal) {
      return (
        <div
          className="modal-backdrop"
          onClick={() => {
            if (this.props.onDismiss) {
              this.setState({ hasError: false, isChunkError: false });
              this.props.onDismiss();
            }
          }}
        >
          {card}
        </div>
      );
    }

    return card;
  }
}
