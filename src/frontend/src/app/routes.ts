import { lazyPage } from './lazy-page';

export const ExperiencePage = lazyPage(() => import('@/pages/experience-page'));
export const LabPage = lazyPage(() => import('@/pages/lab-page'));

export const preloadPage = async (path: string) => {
  if (path === '/experience') await ExperiencePage.preload();
  if (path === '/lab') await LabPage.preload();
};

/** Sections that used to be on the home page. Links to them are in other people's messages, so they keep working. */
export function movedAnchor(hash: string) {
  if (hash === '#playground' || hash === '#technology') return `/lab${hash}`;
  if (hash === '#about') return '/#skills';
  if (hash === '#experience') return '/experience';
  if (hash.startsWith('#role-')) return `/experience${hash}`;
  return null;
}
