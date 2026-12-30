import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import axe from 'axe-core';
import { describe, expect, it } from 'vitest';

import { matching } from '@/test/setup';
import { renderAt } from '@/test/render';
import { loadBundle } from './bundle';
import { headHtml, metaFor, publicPaths } from './pages';

const violations = async (container: Element) => {
  // Colour needs a real browser; the end-to-end tests check it.
  const { violations } = await axe.run(container, { rules: { 'color-contrast': { enabled: false } } });
  return violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`);
};

describe.each(['', '/pl'])('pages under "%s/"', (prefix) => {
  it.each(['/', '/recruiter', '/privacy', '/work/smartiq-migration', '/nothing-here'])('%s renders one h1 without accessibility violations', async (path) => {
    const { container } = await renderAt(prefix + path);
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(await violations(container)).toEqual([]);
  });
});

describe('home page', () => {
  it('shows every role, case study and commercial technology from the profile', async () => {
    const { content, container } = await renderAt('/');
    for (const p of content.positions) expect(container).toHaveTextContent(`${p.role}, ${p.company}`);
    for (const p of content.projects) expect(screen.getByRole('link', { name: p.title })).toHaveAttribute('href', `/work/${p.id}`);
    for (const t of content.technologies.items) expect(container).toHaveTextContent(t.label);
  });

  it('filters roles and opens one', async () => {
    const { container, ui } = await renderAt('/');
    const user = userEvent.setup();
    const section = within(container.querySelector<HTMLElement>('#experience')!);
    const before = section.getAllByRole('heading', { level: 3 }).length;
    await user.click(section.getByRole('button', { name: ui.experience.tags.cloud }));
    const after = section.getAllByRole('heading', { level: 3 }).length;
    expect(after).toBeGreaterThan(0);
    expect(after).toBeLessThan(before);
  });

  it('explains what happens when a component of the hero model is taken down', async () => {
    const { ui } = await renderAt('/');
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: ui.hero.take(ui.hero.nodes.gateway) }));
    expect(screen.getByText(ui.hero.status.gateway as string)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: ui.hero.restore }));
    expect(screen.queryByText(ui.hero.status.gateway as string)).not.toBeInTheDocument();
  });

  it('offers the technology list with relationships when WebGL is missing', async () => {
    matching.add('(min-width: 48rem)');
    const { container, ui } = await renderAt('/');
    const map = within(container.querySelector<HTMLElement>('#technology')!);
    expect(container.querySelector('canvas')).toBeNull();
    expect(map.queryByRole('button', { name: ui.technology.view3d })).toBeNull();
    await userEvent.click(map.getByRole('button', { name: /^Kubernetes/ }));
    expect(map.getByRole('heading', { name: 'Kubernetes' })).toBeInTheDocument();
    expect(map.getByText(ui.technology.related)).toBeInTheDocument();
  });

  it('switches the playground scenario and shows a component explanation', async () => {
    const { playground } = await renderAt('/');
    const user = userEvent.setup();
    await user.click(screen.getByRole('tab', { name: playground['circuit-breaker']!.name }));
    const node = playground['circuit-breaker']!.nodes.breaker!;
    await user.click(screen.getByRole('button', { name: new RegExp(`^${node.label}`) }));
    expect(screen.getByText(node.text)).toBeInTheDocument();
  });

  it('switches the language and keeps the page', async () => {
    await renderAt('/recruiter');
    await userEvent.click(screen.getByRole('link', { name: /polski/i }));
    await waitFor(() => expect(document.documentElement.lang).toBe('pl'));
    expect(screen.getByRole('heading', { name: 'Pobierz CV' })).toBeInTheDocument();
  });
});

describe('recruiter page', () => {
  it('has contact, roles and all twelve CV files, and no 3D', async () => {
    const { container, content } = await renderAt('/recruiter');
    expect(screen.getByRole('link', { name: content.profile.contact.email })).toBeInTheDocument();
    expect(container.querySelectorAll('a[href^="/cv/"]').length).toBeGreaterThanOrEqual(12);
    expect(container.querySelector('canvas')).toBeNull();
  });
});

describe('metadata', () => {
  it('gives every page its own title and description', async () => {
    const bundle = await loadBundle('en');
    const metas = publicPaths(bundle).map((p) => metaFor(p, bundle));
    expect(new Set(metas.map((m) => m.title)).size).toBe(metas.length);
    expect(new Set(metas.map((m) => m.description)).size).toBe(metas.length);
  });

  it('marks unknown pages as noindex and escapes structured data', async () => {
    const bundle = await loadBundle('en');
    expect(headHtml(metaFor('/unknown', bundle), bundle)).toContain('noindex');
    const home = headHtml(metaFor('/', bundle), bundle);
    const json = /ld\+json">(.*?)<\/script>/.exec(home)![1]!;
    expect(json).not.toContain('<');
    expect(JSON.parse(json)).toMatchObject({ '@type': 'ProfilePage', mainEntity: { name: bundle.content.profile.identity.fullName } });
  });
});
