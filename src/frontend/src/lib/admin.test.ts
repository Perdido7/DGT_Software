import { describe, expect, it } from 'vitest';

import { campaignUrl, change, daysIn, defaultInterval, LABEL_RULE, labelProblem, lastDays, neutralCampaignId, rangeError } from './admin';

describe('date range', () => {
  it('counts in UTC and includes today', () => {
    const lateEvening = Date.parse('2026-12-30T23:59:00Z');
    expect(lastDays(1, lateEvening)).toEqual({ from: '2026-12-30', to: '2026-12-30' });
    expect(lastDays(30, lateEvening)).toEqual({ from: '2026-12-01', to: '2026-12-30' });
    expect(daysIn({ from: '2026-03-01', to: '2026-04-30' })).toBe(61);
  });

  it('explains an invalid range', () => {
    expect(rangeError({ from: '2026-12-01', to: '2026-12-30' })).toBeNull();
    expect(rangeError({ from: '2026-12-30', to: '2026-12-01' })).toMatch(/must not be after/);
    expect(rangeError({ from: '2020-01-01', to: '2026-12-01' })).toMatch(/at most 400/);
    expect(rangeError({ from: '', to: '2026-12-01' })).toMatch(/both/);
    expect(rangeError({ from: 'x', to: 'y' })).not.toBeNull();
  });

  it('groups long ranges', () => {
    expect([30, 90, 365].map((d) => defaultInterval(lastDays(d)))).toEqual(['day', 'week', 'month']);
  });
});

it('shows no percentage without an earlier period', () => {
  expect(change(5, 0)).toBeNull();
  expect(change(15, 10)).toBe(50);
  expect(change(0, 10)).toBe(-100);
});

describe('campaign link', () => {
  it('builds a link and leaves empty labels out', () => {
    const link = { origin: 'https://me.example', path: '/recruiter', source: 'linkedin', medium: '', campaign: 'app-1' };
    expect(campaignUrl(link)).toBe('https://me.example/recruiter?utm_source=linkedin&utm_campaign=app-1');
  });

  it('warns about personal data and generates neutral identifiers', () => {
    expect(labelProblem('anna@firma.pl')).toMatch(/e-mail/);
    expect(labelProblem('Two Words')).toMatch(/lower-case/);
    expect(labelProblem('')).toBeNull();
    expect(neutralCampaignId(new Date('2026-12-30'))).toMatch(LABEL_RULE);
  });
});
