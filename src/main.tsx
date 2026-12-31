import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import '@fontsource-variable/bricolage-grotesque/index.css';
import '@fontsource-variable/dm-sans/index.css';
import './styles.css';
import App from './App';
import { initInstallCapture } from './services/install';

initInstallCapture();
registerSW({ immediate: true });

const root = document.getElementById('root');
if (root) {
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}
