import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './styles/tokens.css';
import './styles/global.css';
import './styles/components.css';
import './styles/home.css';
import './styles/search.css';
import './styles/show.css';
import './styles/lists.css';
import './styles/discover.css';
import './styles/profile.css';
import './styles/upcoming.css';
import './styles/friends.css';
import './styles/chat.css';
import './styles/tour.css';
import './styles/setup.css';
import './styles/pick.css';
import './styles/admin.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// Offline support: only in the real build (it would cache stale files while developing).
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`, { scope: import.meta.env.BASE_URL }).catch(() => {});
  });
}
