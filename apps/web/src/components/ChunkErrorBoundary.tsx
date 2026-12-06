import { Component, type ErrorInfo, type ReactNode } from 'react';
import { RefreshCw } from 'lucide-react';
import type { Locale } from '../i18n/terms.ts';

interface ChunkErrorBoundaryProps {
  locale: Locale;
  onReloadApp: () => void;
  onDismiss?: () => void;
  children: ReactNode;
}

interface ChunkErrorBoundaryState {
  hasError: boolean;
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
  override state: ChunkErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ChunkErrorBoundaryState {
    return { hasError: true };
  }

  override componentDidCatch(_error: Error, _info: ErrorInfo): void {
    // Error is handled via inline recovery UI
  }

  override render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const ru = this.props.locale === 'ru';
    return (
      <div className="chunk-error-card" role="alert">
        <div className="chunk-error-text">
          <strong>
            {ru
              ? 'Модуль не загрузился — вероятно, вышло обновление'
              : 'Module failed to load — an app update may be available'}
          </strong>
          <span>
            {ru
              ? 'Обновите приложение, чтобы подгрузить актуальную версию. Ваши сохранённые карты не пострадают.'
              : 'Refresh the app to load the latest version. Your saved charts are safe.'}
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
                this.setState({ hasError: false });
                this.props.onDismiss?.();
              }}
            >
              {ru ? 'Закрыть' : 'Close'}
            </button>
          )}
        </div>
      </div>
    );
  }
}
