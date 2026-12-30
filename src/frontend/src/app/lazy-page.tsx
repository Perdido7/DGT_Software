import { use, type ComponentType } from 'react';

/**
 * A page in its own file. Unlike `React.lazy` it can be loaded ahead of rendering, so the prerendered HTML contains
 * the page and the browser can hydrate it without showing a fallback first.
 */
export function lazyPage(load: () => Promise<{ default: ComponentType }>) {
  let Page: ComponentType | undefined;
  let promise: Promise<void> | undefined;
  const preload = () =>
    (promise ??= load().then((module) => {
      Page = module.default;
    }));
  const LazyPage = () => {
    if (!Page) use(preload());
    return Page && <Page />;
  };
  return Object.assign(LazyPage, { preload });
}
