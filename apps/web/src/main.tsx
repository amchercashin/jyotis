import { StrictMode, Suspense, lazy, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { isStandalonePediaSearch } from '@jyotish/knowledge/routing';
import './styles/app.css';
import { sharedComputeService } from './services/computeService.ts';
import { reportBootProgress, reportWasmProgress } from './services/bootProgress.ts';
import { App } from './App.tsx';

const StandalonePediaApp = lazy(() =>
  import('./components/StandalonePediaApp.tsx').then((m) => ({ default: m.StandalonePediaApp })),
);

let wasmWarmed = false;
function startWasmWarmup(): void {
  if (wasmWarmed) return;
  wasmWarmed = true;
  reportBootProgress(0.26, 'wasm');
  sharedComputeService.onBootProgress(reportWasmProgress);
  sharedComputeService.warmup();
}

const initialStandalonePedia =
  typeof window !== 'undefined' && isStandalonePediaSearch(window.location.search);

if (!initialStandalonePedia) {
  // Start WASM worker download immediately in parallel with React mount!
  startWasmWarmup();
}

function RootRouter() {
  const [standalonePedia, setStandalonePedia] = useState(initialStandalonePedia);

  if (standalonePedia) {
    return (
      <Suspense fallback={null}>
        <StandalonePediaApp
          onOpenFullApp={() => {
            const url = new URL(window.location.href);
            url.searchParams.delete('window');
            url.hash = '';
            window.history.replaceState(null, '', `${url.pathname}${url.search}`);
            startWasmWarmup();
            setStandalonePedia(false);
          }}
        />
      </Suspense>
    );
  }

  return <App />;
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RootRouter />
  </StrictMode>,
);
