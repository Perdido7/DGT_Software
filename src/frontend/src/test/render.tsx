import { render } from '@testing-library/react';
import { StrictMode } from 'react';
import { MemoryRouter } from 'react-router';

import { App } from '@/app/app';
import { loadBundle, localeOf } from '@/app/bundle';

/** Renders the whole application at an address, with the real content. */
export async function renderAt(path: string) {
  const bundle = await loadBundle(localeOf(path.split(/[?#]/)[0]!));
  const view = render(
    <StrictMode>
      <MemoryRouter initialEntries={[path]}>
        <App initial={bundle} />
      </MemoryRouter>
    </StrictMode>,
  );
  return { ...view, ...bundle };
}
