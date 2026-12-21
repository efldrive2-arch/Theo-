import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import { LanguageProvider } from './data/i18n.ts';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <LanguageProvider>
    <App />
  </LanguageProvider>
);
