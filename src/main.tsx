import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';
import { I18nProvider } from './i18n';
import { installMobileZoomGuard } from './utils/zoomGuard';
import { registerPwaServiceWorker } from './services/pwaAndNotificationService';

// Prevent unintended two-finger pinch-zoom / double-tap zoom on mobile PWA
installMobileZoomGuard();

// Register Service Worker for offline shell & push notification support
void registerPwaServiceWorker();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <I18nProvider>
      <App />
    </I18nProvider>
  </React.StrictMode>
);
