import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/app.css';
import { sharedComputeService } from './services/computeService.ts';
import { reportBootProgress, reportWasmProgress } from './services/bootProgress.ts';
import { App } from './App.tsx';

// Start WASM worker download immediately in parallel with React mount!
reportBootProgress(0.26, 'wasm');
sharedComputeService.onBootProgress(reportWasmProgress);
sharedComputeService.warmup();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
