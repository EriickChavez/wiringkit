import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.js';
import { WiringProvider } from './wiring/index.js';

const rootElement = document.getElementById('root');
if (rootElement === null) {
  throw new Error('Root element not found');
}

createRoot(rootElement).render(
  <StrictMode>
    <WiringProvider>
      <App />
    </WiringProvider>
  </StrictMode>,
);
