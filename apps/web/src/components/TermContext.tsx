import { createContext, useContext, type ReactNode } from 'react';
import type { CelestialBody } from '@jyotish/core';
import type { Locale, TerminologyStyle } from '../i18n/terms.ts';

export interface TermContextValue {
  readonly locale: Locale;
  readonly terminology: TerminologyStyle;
  readonly termHints: boolean;
  readonly openPedia: (termId?: string) => void;
  readonly selectGraha?: (body: CelestialBody) => void;
}

const TermContext = createContext<TermContextValue>({
  locale: 'ru',
  terminology: 'localized',
  termHints: true,
  openPedia: () => {},
});

export function TermContextProvider({
  value,
  children,
}: {
  value: TermContextValue;
  children: ReactNode;
}) {
  return <TermContext.Provider value={value}>{children}</TermContext.Provider>;
}

export function useTermContext(): TermContextValue {
  return useContext(TermContext);
}
