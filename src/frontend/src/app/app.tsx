import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Route, Routes, useLocation, useNavigate, useNavigationType } from 'react-router';

import { analytics } from '@/lib/analytics';
import { SiteLayout } from '@/components/templates/site-layout';
import { CasePage } from '@/pages/case-page';
import { HomePage } from '@/pages/home-page';
import { NotFoundPage } from '@/pages/not-found-page';
import { PrivacyPage } from '@/pages/privacy-page';
import { RecruiterPage } from '@/pages/recruiter-page';
import { BundleContext, localeOf, localize, withoutLocale, type Bundle } from './bundle';
import { languageApplied } from './language';
import { metaFor } from './pages';
import { ExperiencePage, LabPage, movedAnchor } from './routes';
import { loadTexts, readyTexts } from './texts';

const AdminPage = lazy(() => import('@/pages/admin-page'));

export function App({ initial }: { initial: Bundle }) {
  const { pathname } = useLocation();
  const bundle = useBundleFor(pathname, initial);
  if (pathname.startsWith('/admin')) {
    return (
      <BundleContext value={bundle}>
        <Suspense>
          <AdminPage />
        </Suspense>
      </BundleContext>
    );
  }
  return (
    <BundleContext value={bundle}>
      <RouteEffects bundle={bundle} />
      <Routes>
        {/* One route for both languages, so a switch updates the page instead of building a new one. */}
        <Route path="/pl?" element={<SiteLayout />}>
          <Route index element={<HomePage />} />
          <Route path="experience" element={<ExperiencePage />} />
          <Route path="lab" element={<LabPage />} />
          <Route path="recruiter" element={<RecruiterPage />} />
          <Route path="privacy" element={<PrivacyPage />} />
          <Route path="work/:slug" element={<CasePage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </BundleContext>
  );
}

/** The texts for the current address. Until they are there, for example after the back button, the previous ones stay. */
function useBundleFor(pathname: string, initial: Bundle): Bundle {
  const wanted = localeOf(pathname);
  const [bundle, setBundle] = useState(initial);
  const texts = wanted === bundle.locale ? null : readyTexts('site', wanted);
  const current = texts ? { ...texts, locale: wanted } : bundle;
  if (current !== bundle) setBundle(current);

  useEffect(() => {
    if (wanted === current.locale) return;
    let active = true;
    void loadTexts('site', wanted).then((next) => active && setBundle({ ...next, locale: wanted }));
    return () => {
      active = false;
    };
  }, [wanted, current.locale]);
  return current;
}

function RouteEffects({ bundle }: { bundle: Bundle }) {
  const { pathname, hash, state, key } = useLocation();
  const action = useNavigationType();
  const navigate = useNavigate();
  const shown = useRef<string>(null);
  const places = useRef(new Map<string, number>());
  // Plain links to a part of the page have no key of their own.
  const entry = `${key} ${pathname}${hash}`;

  // A layout effect, because a shorter next page moves the scroll position before other effects run.
  useLayoutEffect(() => {
    const remember = () => places.current.set(entry, window.scrollY);
    window.addEventListener('scroll', remember, { passive: true });
    return () => window.removeEventListener('scroll', remember);
  }, [entry]);

  useLayoutEffect(() => {
    if (localeOf(pathname) === bundle.locale) languageApplied();
  }, [pathname, bundle.locale]);

  useEffect(() => {
    if (localeOf(pathname) !== bundle.locale) return;
    const path = withoutLocale(pathname);
    const meta = metaFor(path, bundle);
    document.title = meta.title;
    document.documentElement.lang = bundle.locale;
    analytics.start();
    // Only known pages are counted; a mistyped address is not worth storing.
    if (meta.index) analytics.pageView(path, bundle.locale);
  }, [pathname, bundle]);

  useEffect(() => {
    const moved = withoutLocale(pathname) === '/' && movedAnchor(hash);
    if (moved) {
      void navigate(localize(localeOf(pathname), moved), { replace: true });
      return;
    }
    const before = shown.current;
    shown.current = pathname;
    // The browser itself scrolls on the first load, after a plain link to a part of the page and on the way back from it.
    if (before === null || (before === pathname && action === 'POP')) return;
    if ((state as { keepScroll?: boolean } | null)?.keepScroll) return;
    const place = action === 'POP' && places.current.get(entry);
    if (place) {
      window.scrollTo({ top: place, behavior: 'instant' });
      return;
    }
    const target = hash && document.getElementById(hash.slice(1));
    if (target) target.scrollIntoView();
    else window.scrollTo(0, 0);
  }, [pathname, hash, state, entry, action, navigate]);

  return null;
}
