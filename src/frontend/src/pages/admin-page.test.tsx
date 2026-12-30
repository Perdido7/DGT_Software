import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { renderAt } from '@/test/render';

const totals = { visits: 120, pageViews: 200, interactions: 60, landingViews: 90, recruiterViews: 40, cvDownloads: 12, contactClicks: 3, linkClicks: 5, playgroundInteractions: 8 };
const answers: Record<string, unknown> = {
  me: { name: 'Owner', authMode: 'entra' },
  summary: {
    from: '2026-12-01', to: '2026-12-30', totals, previous: { ...totals, visits: 100 }, quick: { today: 4, last7Days: 30, last30Days: 120 },
    pages: [{ key: '/', count: 90 }], sections: [], cvDownloads: [{ key: 'ats-pl-pdf', count: 12 }], contacts: [], playground: [], languages: [],
    funnel: [{ step: 'landing', count: 90 }],
  },
  timeline: { interval: 'day', points: [{ date: '2026-12-01', visits: 120, pageViews: 200, interactions: 60 }] },
  sources: { sources: [{ key: 'linkedin', visits: 70, cvDownloads: 9, contactClicks: 2 }], mediums: [], referrers: [] },
  campaigns: { campaigns: [] },
};
const api = vi.fn<(input: string) => Response>();
const respond = (status: number, only?: string) =>
  api.mockImplementation((input) => {
    const name = /\/(\w+)(\?|$)/.exec(input)![1]!;
    return status !== 200 && (!only || only === name) ? Response.json({ detail: 'Storage is unavailable.' }, { status }) : Response.json(answers[name]);
  });

beforeEach(() => {
  api.mockReset();
  vi.stubGlobal('fetch', (input: string) => Promise.resolve(api(input)));
});

describe('admin page', () => {
  it('asks to sign in on 401 and loads no numbers', async () => {
    respond(401);
    await renderAt('/admin/analytics');
    expect(await screen.findByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/admin/signin?returnUrl=/admin/analytics');
    expect(api.mock.calls.every(([url]) => url.endsWith('/me'))).toBe(true);
  });

  it('explains missing permission on 403', async () => {
    respond(403);
    await renderAt('/admin/analytics');
    expect(await screen.findByRole('heading', { name: 'This account has no access' })).toBeInTheDocument();
  });

  it('shows the numbers with the change against the previous period', async () => {
    respond(200);
    await renderAt('/admin/analytics');
    const visits = (await screen.findByRole('button', { name: 'Visits' })).closest('div')!;
    expect(within(visits).getByText('120')).toBeInTheDocument();
    expect(visits).toHaveTextContent('+20%');
    expect(screen.getByRole('cell', { name: 'linkedin' })).toBeInTheDocument();
    expect(screen.getByText('ATS CV, Polish, PDF')).toBeInTheDocument();
    expect(screen.getByText(/Four independent counters/)).toBeInTheDocument();
  });

  it('asks the server for the chosen period', async () => {
    respond(200);
    await renderAt('/admin/analytics?from=2026-01-01&to=2026-06-30');
    await screen.findByRole('button', { name: 'Visits' });
    expect(api.mock.calls.map(([url]) => url)).toContain('/api/admin/analytics/timeline?from=2026-01-01&to=2026-06-30&interval=week');
    expect(screen.getByRole('link', { name: 'Download CSV' })).toHaveAttribute('href', '/api/admin/analytics/export?from=2026-01-01&to=2026-06-30');
  });

  it('offers a retry when storage is down', async () => {
    respond(503, 'summary');
    await renderAt('/admin/analytics');
    expect(await screen.findByRole('alert')).toHaveTextContent('Storage is unavailable.');
    respond(200);
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('button', { name: 'Visits' })).toBeInTheDocument();
  });

  it('refuses personal data in a campaign link', async () => {
    respond(200);
    await renderAt('/admin/analytics');
    const campaign = await screen.findByLabelText('Campaign, optional');
    await userEvent.type(campaign, 'anna@firma.pl');
    expect(screen.getByText(/Never put an e-mail address/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Copy link' })).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Generate a neutral identifier' }));
    expect(screen.getByRole('button', { name: 'Copy link' })).toBeEnabled();
  });
});
