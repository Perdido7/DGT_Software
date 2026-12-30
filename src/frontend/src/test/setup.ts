import '@testing-library/jest-dom/vitest';
import { cleanup, configure } from '@testing-library/react';
import { afterEach, beforeEach, vi } from 'vitest';

configure({ asyncUtilTimeout: 8000, getElementError: (message) => new Error(message ?? '') });

/** Media queries that match in the current test. jsdom has no layout, so tests say what the device looks like. */
export const matching = new Set<string>();

beforeEach(() => {
  matching.clear();
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: matching.has(query), media: query, addEventListener: () => {}, removeEventListener: () => {},
  }));
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      observe() {}
      disconnect() {}
    },
  );
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  Element.prototype.scrollIntoView = () => {};
  window.scrollTo = () => {};
  // jsdom has no WebGL, which is the fallback case the site has to handle.
  HTMLCanvasElement.prototype.getContext = () => null;
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
