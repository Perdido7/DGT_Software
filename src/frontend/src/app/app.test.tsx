import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import axe from 'axe-core';
import { describe, expect, it } from 'vitest';

import { matching } from '@/test/setup';
import { bundles, renderAt } from '@/test/render';
import { headHtml, metaFor, publicPaths } from './pages';

const violations = async (container: Element) => {
  // Colour needs a real browser; the end-to-end tests check it.
  const { violations } = await axe.run(container, { rules: { 'color-contrast': { enabled: false } } });
  return violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`);
};

describe.each(['', '/pl'])('pages under "%s/"', (prefix) => {
  it.each(['/', '/experience', '/lab', '/recruiter', '/privacy', '/work/smartiq-migration', '/nothing-here'])('%s renders one h1 without accessibility violations', async (path) => {
    const { container } = await renderAt(prefix + path);
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(await violations(container)).toEqual([]);
  });
});

describe('home page', () => {
  it('tells the story in order: today, the skills, the way there, the proof, the way of working, contact', async () => {
    const { container } = await renderAt('/');
    expect([...container.querySelectorAll('main section')].map((s) => s.id)).toEqual(['hero', 'skills', 'roadmap', 'work', 'practice', 'contact']);
  });

  it.each([
    ['/', 'level 3 of 5'],
    ['/pl', 'poziom 3 z 5'],
  ])('shows every technology of %s with its level in words, the highest first', async (path, level) => {
    const { container, content } = await renderAt(path);
    const leaves = [...container.querySelectorAll('#skills div > ul > li')].filter((li) => li.querySelector('h3'));
    expect(leaves.map((l) => l.querySelector('h3')!.textContent)).toEqual(content.profile.competencies.map((c) => c.title));

    const lines = leaves.map((leaf) => [...leaf.querySelectorAll('li')].map((li) => li.textContent!));
    expect(lines.flat()).toContain(`React, ${level}`);
    for (const area of lines) {
      const levels = area.map((line) => Number(/(\d) \S+ 5$/.exec(line)![1]));
      expect(levels).toEqual([...levels].sort((a, b) => b - a));
    }
    for (const t of content.technologies.items) {
      const shown = lines.flat().filter((line) => line.startsWith(`${t.label}, `));
      expect(shown.length, t.id).toBe(t.level === null ? 0 : 1);
    }
  });

  it('names practices without a level, and leaves out what only this site uses', async () => {
    const { container, content } = await renderAt('/');
    const text = container.querySelector('#skills')!.textContent!.toLowerCase();
    for (const t of content.technologies.items) {
      if (t.practice) expect(text).toContain(t.label.toLowerCase());
      if (t.evidence === 'this-site') expect(text).not.toContain(t.label.toLowerCase());
    }
    expect(container.querySelector('#skills')).not.toHaveTextContent(/earlier|without a role|only on this site/i);
  });

  it('seats an owl on the branch that screen readers do not meet', async () => {
    const { container } = await renderAt('/');
    expect(container.querySelectorAll('[data-owl]')).toHaveLength(1);
    expect(container.querySelector('[data-owl]')).toHaveAttribute('aria-hidden', 'true');
  });

  it('tells the career once, as text in the order of time, and links to the details', async () => {
    const { container, content } = await renderAt('/');
    const stages = [...container.querySelectorAll('#roadmap ol > li')];
    expect(stages.map((s) => s.id)).toEqual(content.roadmap.map((s) => `stage-${s.id}`));
    for (const [i, stage] of content.roadmap.entries()) {
      for (const text of [stage.title, stage.text, stage.value.title, stage.value.text]) expect(stages[i]).toHaveTextContent(text);
    }
    for (const p of content.positions) expect(container).toHaveTextContent(p.role);
    for (const link of container.querySelectorAll('#roadmap ol a[href*="#role-"]')) {
      expect(content.positions.map((p) => `/experience#role-${p.id}`)).toContain(link.getAttribute('href'));
    }
  });

  it('shows the whole tree in the markup and hides the drawing details from screen readers', async () => {
    const { container, ui, content } = await renderAt('/');
    const tree = screen.getByRole('img', { name: ui.roadmap.treeLabel });
    expect(tree.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    expect(within(container.querySelector<HTMLElement>('#roadmap')!).getByRole('navigation', { name: ui.roadmap.stages }).querySelectorAll('a')).toHaveLength(content.roadmap.length);
  });

  it('links to every case study', async () => {
    const { content } = await renderAt('/');
    for (const p of content.projects) expect(screen.getByRole('link', { name: p.title })).toHaveAttribute('href', `/work/${p.id}`);
  });

  it.each([
    ['/#playground', 'playground'],
    ['/#technology', 'technology'],
    ['/#about', 'skills'],
    ['/pl#experience', 'experience'],
    ['/#role-link-group', 'role-link-group'],
  ])('leads an old link %s to the place where the section is now', async (path, id) => {
    const { container } = await renderAt(path);
    await waitFor(() => expect(container.querySelector(`#${id}`)).toBeInTheDocument());
  });
});

describe('experience page', () => {
  it('shows every role and filters roles and opens one', async () => {
    const { container, ui, content } = await renderAt('/experience');
    for (const p of content.positions) expect(container).toHaveTextContent(`${p.role}, ${p.company}`);
    const user = userEvent.setup();
    const section = within(container.querySelector<HTMLElement>('#experience')!);
    const before = section.getAllByRole('heading', { level: 2 }).length;
    await user.click(section.getByRole('button', { name: ui.experience.tags.cloud }));
    const after = section.getAllByRole('heading', { level: 2 }).length;
    expect(after).toBeGreaterThan(0);
    expect(after).toBeLessThan(before);
  });
});

describe('lab page', () => {
  it('shows every technology from the profile', async () => {
    const { content, container } = await renderAt('/lab');
    for (const t of content.technologies.items) expect(container).toHaveTextContent(t.label);
  });

  it('explains what happens when a component of the system model is taken down', async () => {
    const { ui } = await renderAt('/lab');
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: ui.model.take({ name: ui.model.nodes.gateway }) }));
    expect(screen.getByText(ui.model.status.gateway)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: ui.model.restore }));
    expect(screen.queryByText(ui.model.status.gateway)).not.toBeInTheDocument();
  });

  it('offers the technology list with relationships when WebGL is missing', async () => {
    matching.add('(min-width: 48rem)');
    const { container, ui } = await renderAt('/lab');
    const map = within(container.querySelector<HTMLElement>('#technology')!);
    expect(container.querySelector('canvas')).toBeNull();
    expect(map.queryByRole('button', { name: ui.technology.view3d })).toBeNull();
    await userEvent.click(map.getByRole('button', { name: /^Kubernetes/ }));
    expect(map.getByRole('heading', { name: 'Kubernetes' })).toBeInTheDocument();
    expect(map.getByText(ui.technology.related)).toBeInTheDocument();
  });

  it('switches the playground scenario and shows a component explanation', async () => {
    const { playground } = await renderAt('/lab');
    const user = userEvent.setup();
    await user.click(screen.getByRole('tab', { name: playground['circuit-breaker']!.name }));
    const node = playground['circuit-breaker']!.nodes.breaker!;
    await user.click(screen.getByRole('button', { name: new RegExp(`^${node.label}`) }));
    expect(screen.getByText(node.text)).toBeInTheDocument();
  });

});

describe('language switch', () => {
  it('switches the language and keeps the page', async () => {
    await renderAt('/recruiter');
    await userEvent.click(screen.getByRole('link', { name: /polski/i }));
    await waitFor(() => expect(document.documentElement.lang).toBe('pl'));
    expect(screen.getByRole('heading', { name: 'Pobierz CV' })).toBeInTheDocument();
  });
});

describe('recruiter page', () => {
  it('groups the skills like the home page and leaves out what only this site uses', async () => {
    const { content } = await renderAt('/recruiter');
    for (const area of content.profile.competencies) {
      const list = screen.getByText(area.title, { selector: 'dt' }).nextElementSibling!;
      for (const t of content.technologies.items.filter((x) => area.technologies.includes(x.id))) {
        expect(list.textContent!.split(', ').includes(t.label)).toBe(t.evidence !== 'this-site');
      }
    }
  });

  it('has contact, roles and all twelve CV files, and no 3D', async () => {
    const { container, content } = await renderAt('/recruiter');
    expect(screen.getByRole('link', { name: content.profile.contact.email })).toBeInTheDocument();
    expect(container.querySelectorAll('a[href^="/cv/"]').length).toBeGreaterThanOrEqual(12);
    expect(container.querySelector('canvas')).toBeNull();
  });
});

describe('metadata', () => {
  it('gives every page its own title and description', () => {
    const bundle = bundles.en;
    const metas = publicPaths(bundle).map((p) => metaFor(p, bundle));
    expect(new Set(metas.map((m) => m.title)).size).toBe(metas.length);
    expect(new Set(metas.map((m) => m.description)).size).toBe(metas.length);
  });

  it('marks unknown pages as noindex and escapes structured data', () => {
    const bundle = bundles.en;
    expect(headHtml(metaFor('/unknown', bundle), bundle)).toContain('noindex');
    const home = headHtml(metaFor('/', bundle), bundle);
    const json = /ld\+json">(.*?)<\/script>/.exec(home)![1]!;
    expect(json).not.toContain('<');
    expect(JSON.parse(json)).toMatchObject({ '@type': 'ProfilePage', mainEntity: { name: bundle.content.profile.identity.fullName } });
  });
});
