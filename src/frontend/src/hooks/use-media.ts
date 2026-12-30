import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';

export function useMedia(query: string) {
  const subscribe = useCallback(
    (notify: () => void) => {
      const media = window.matchMedia(query);
      media.addEventListener('change', notify);
      return () => media.removeEventListener('change', notify);
    },
    [query],
  );
  return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches, () => false);
}

export const useReducedMotion = () => useMedia('(prefers-reduced-motion: reduce)');

const noop = () => () => {};
/** False during prerendering and the first client render, so both produce the same markup. */
export const useHydrated = () => useSyncExternalStore(noop, () => true, () => false);

/** True once the browser has finished the work of loading the page. Animations wait for it, so they never delay the first tap. */
export function useIdle() {
  const [idle, setIdle] = useState(false);
  useEffect(() => {
    const start = () => setIdle(true);
    if ('requestIdleCallback' in window) {
      const handle = requestIdleCallback(start, { timeout: 2500 });
      return () => cancelIdleCallback(handle);
    }
    const timer = setTimeout(start, 800);
    return () => clearTimeout(timer);
  }, []);
  return idle;
}

export function useVisible<T extends Element>(rootMargin = '0px') {
  const ref = useRef<T>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!ref.current) return;
    const observer = new IntersectionObserver(([entry]) => setVisible(Boolean(entry?.isIntersecting)), { rootMargin });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [rootMargin]);
  return [ref, visible] as const;
}

let webgl: boolean | undefined;
/**
 * WebGL on a real graphics card. Software renderers, common on remote desktops, reach a few frames per second and
 * Chrome misplaces a partly visible canvas there, so those visitors get the SVG board and the list. `?force3d` skips this check.
 */
export function supports3D() {
  if (webgl === undefined) {
    try {
      const gl = document.createElement('canvas').getContext('webgl2');
      const info = gl?.getExtension('WEBGL_debug_renderer_info');
      const renderer = info ? String(gl!.getParameter(info.UNMASKED_RENDERER_WEBGL)) : '';
      const software = /swiftshader|llvmpipe|software|basic render/i.test(renderer);
      webgl = Boolean(gl) && (!software || new URLSearchParams(window.location.search).has('force3d'));
      gl?.getExtension('WEBGL_lose_context')?.loseContext();
    } catch {
      webgl = false;
    }
  }
  return webgl;
}
