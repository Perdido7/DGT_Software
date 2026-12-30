import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Route, Routes, useLocation } from 'react-router';

import { analytics } from '@/lib/analytics';
import { SiteLayout } from '@/components/templates/site-layout';
import { CasePage } from '@/pages/case-page';
import { HomePage } from '@/pages/home-page';
import { NotFoundPage } from '@/pages/not-found-page';
import { PrivacyPage } from '@/pages/privacy-page';
import { RecruiterPage } from '@/pages/recruiter-page';
import { BundleContext, loadBundle, localeOf, withoutLocale, type Bundle } from './bundle';
import { metaFor } from './pages';

const AdminPage = lazy(() => import('@/pages/admin-page'));

export function App({ initial }: { initial: Bundle }) {
  const { pathname } = useLocation();
  const [bundle, setBundle] = useState(initial);
  const wanted = localeOf(pathname);
  const isAdmin = pathname.startsWith('/admin');

  useEffect(() => {
    if (wanted === bundle.locale) return;
    let current = true;
    void loadBundle(wanted).then((next) => current && setBundle(next));
    return () => {
      current = false;
    };
  }, [wanted, bundle.locale]);

  return (
    <BundleContext value={bundle}>
      {isAdmin ? (
        <Suspense>
          <AdminPage />
        </Suspense>
      ) : (
        <>
          <RouteEffects bundle={bundle} />
          <Routes>
            {['/', '/pl'].map((base) => (
              <Route key={base} path={base} element={<SiteLayout />}>
                <Route index element={<HomePage />} />
                <Route path="recruiter" element={<RecruiterPage />} />
                <Route path="privacy" element={<PrivacyPage />} />
                <Route path="work/:slug" element={<CasePage />} />
                <Route path="*" element={<NotFoundPage />} />
              </Route>
            ))}
          </Routes>
        </>
      )}
    </BundleContext>
  );
}

function RouteEffects({ bundle }: { bundle: Bundle }) {
  const { pathname, hash } = useLocation();
  const first = useRef(true);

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
    if (first.current) {
      first.current = false;
      return;
    }
    const target = hash && document.getElementById(hash.slice(1));
    if (target) target.scrollIntoView();
    else window.scrollTo(0, 0);
  }, [pathname, hash]);

  return null;
}
