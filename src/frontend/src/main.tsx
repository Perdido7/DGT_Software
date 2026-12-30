import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';

import './index.css';
import { App } from '@/app/app';
import { loadBundle, localeOf } from '@/app/bundle';

const root = document.getElementById('root')!;
const bundle = await loadBundle(localeOf(window.location.pathname));
const app = (
  <StrictMode>
    <BrowserRouter>
      <App initial={bundle} />
    </BrowserRouter>
  </StrictMode>
);

if (root.firstElementChild) hydrateRoot(root, app);
else createRoot(root).render(app);
