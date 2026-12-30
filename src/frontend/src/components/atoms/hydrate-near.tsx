import { Suspense, use, type ReactNode } from 'react';
import { useLocation } from 'react-router';

interface Props {
  /** Id of an element inside the prerendered children. */
  id: string;
  children: ReactNode;
}

/**
 * Leaves prerendered HTML as it is until the visitor comes within one screen of it. A suspended component inside a
 * boundary that is being hydrated keeps the server markup, so the text is there from the start and only the JavaScript
 * work waits. Anything rendered in the browser from the beginning appears at once.
 */
export function HydrateNear({ id, children }: Props) {
  const { pathname } = useLocation();
  return (
    <Suspense>
      <Gate id={id} pathname={pathname}>
        {children}
      </Gate>
    </Suspense>
  );
}

function Gate({ id, pathname, children }: Props & { pathname: string }) {
  const pending = whenNear(id, pathname);
  if (pending) use(pending);
  return children;
}

let firstPath: string | undefined;
let navigated = false;
const near = new Set<string>();
const waiting = new Map<string, Promise<void>>();

function whenNear(id: string, pathname: string) {
  if (typeof IntersectionObserver === 'undefined') return null;
  // Only the markup of the first page came from the server. After a navigation, in particular to the other language, it
  // is outdated and must not wait any longer.
  firstPath ??= pathname;
  navigated ||= pathname !== firstPath;
  const element = navigated || near.has(id) ? null : document.getElementById(id);
  if (!element) return null;
  let promise = waiting.get(id);
  if (!promise) {
    promise = new Promise((resolve) => {
      const observer = new IntersectionObserver(
        (entries) => {
          if (!entries.some((e) => e.isIntersecting)) return;
          observer.disconnect();
          near.add(id);
          resolve();
        },
        { rootMargin: '100% 0px' },
      );
      observer.observe(element);
    });
    waiting.set(id, promise);
  }
  return promise;
}
