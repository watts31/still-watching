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

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
