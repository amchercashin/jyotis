import type { Locale } from '../i18n/terms.ts';
import type { ExperienceMode } from '../services/uiPrefs.ts';

interface ModeSwitchProps {
  mode: ExperienceMode;
  onChange: (next: ExperienceMode) => void;
  locale: Locale;
  className?: string;
  disabled?: boolean;
}

/**
 * Constant, always-visible Simple / Astrologer switch.
 * Used on the desktop activity rail, in the mobile overflow menu and in the
 * Simple workspace header so the current mode can never be a hidden fact.
 */
export function ModeSwitch({
  mode,
  onChange,
  locale,
  className,
  disabled = false,
}: ModeSwitchProps) {
  const ru = locale === 'ru';
  return (
    <div
      className={`mode-switch ${className ?? ''}`.trim()}
      role="group"
      aria-label={ru ? 'Режим интерфейса' : 'Interface mode'}
    >
      <button
        type="button"
        className={`mode-switch-btn ${mode === 'simple' ? 'active' : ''}`}
        aria-pressed={mode === 'simple'}
        disabled={disabled}
        onClick={() => onChange('simple')}
      >
        {ru ? 'Простой' : 'Simple'}
      </button>
      <button
        type="button"
        className={`mode-switch-btn ${mode === 'astrologer' ? 'active' : ''}`}
        aria-pressed={mode === 'astrologer'}
        disabled={disabled}
        onClick={() => onChange('astrologer')}
      >
        {ru ? 'Астролог' : 'Astrologer'}
      </button>
    </div>
  );
}
