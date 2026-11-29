import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/index.css';
import App from './App';
import { SiteDataProvider } from './hooks/useSiteData';
import { AuthProvider } from './hooks/useAuth';

// index.html carries a static title/description for crawlers that do not run JavaScript.
// Once React is running, each page manages its own metadata, so remove the static copies to avoid duplicates.
document.querySelectorAll('head > title, head > meta[name="description"]').forEach((el) => el.remove());

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <SiteDataProvider>
      <AuthProvider>
        <App />
      </AuthProvider>
    </SiteDataProvider>
  </StrictMode>,
);
