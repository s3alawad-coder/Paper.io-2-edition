import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  try {
    registerSW({
      immediate: true,
      onRegisterError() {
        // Ignore SW errors on older iOS Safari or private browsing
      }
    });
  } catch {
    // Keep app running normally if SW is unsupported
  }
}

createRoot(document.getElementById('root')!).render(<App />);
