import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';

import './index.css';
import { App } from '@/app/app';
import { localeOf, withoutLocale } from '@/app/bundle';
import { preloadPage } from '@/app/routes';
import { loadTexts, loadTextsFor } from '@/app/texts';

const root = document.getElementById('root')!;
const { pathname } = window.location;
const locale = localeOf(pathname);
const path = withoutLocale(pathname);
const [texts] = await Promise.all([loadTexts('site', locale), loadTextsFor(path, locale), preloadPage(path)]);
const app = (
  <StrictMode>
    <BrowserRouter>
      <App initial={{ ...texts, locale }} />
    </BrowserRouter>
  </StrictMode>
);

if (root.firstElementChild) hydrateRoot(root, app);
else createRoot(root).render(app);
