import { Suspense, use, type ReactNode } from 'react';
import { useLocation, type Location } from 'react-router';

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
  const location = useLocation();
  return (
    <Suspense>
      <Gate id={id} location={location}>
        {children}
      </Gate>
    </Suspense>
  );
}

function Gate({ id, location, children }: Props & { location: Location }) {
  const pending = whenNear(id, location);
  if (pending) use(pending);
  return children;
}

let first: Location | undefined;
let navigated = false;
const near = new Set<string>();
const waiting = new Map<string, Promise<void>>();

function whenNear(id: string, location: Location) {
  if (typeof IntersectionObserver === 'undefined') return null;
  // A navigation ends the waiting, also one to another part of the same page: React removes server markup that gets an
  // update and is still suspended. The page would collapse, and the link would lead nowhere.
  first ??= location;
  navigated ||= location !== first;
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
