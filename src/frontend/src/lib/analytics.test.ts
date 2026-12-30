import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { normalizeLabel, readAttribution, referrerHost } from './analytics';

const read = (address: string, referrer = '') => readAttribution(new URL(address), referrer);

describe('attribution', () => {
  it('reads UTM labels and prefers the short campaign parameter', () => {
    expect(read('https://me.example/?utm_source=LinkedIn&utm_medium=post&utm_campaign=a&campaign=b')).toEqual({
      source: 'linkedin', medium: 'post', campaign: 'b', referrer: null,
    });
  });

  it.each(['jan.kowalski@firma.pl', 'Jan Kowalski', '<script>', 'x'.repeat(41), '', '-start'])('drops the label %j', (value) => {
    expect(normalizeLabel(value)).toBeNull();
  });

  it('keeps only the host of the referrer and ignores its own pages', () => {
    expect(referrerHost('https://www.linkedin.com/in/someone?token=secret', 'me.example')).toBe('www.linkedin.com');
    expect(referrerHost('https://me.example/recruiter', 'me.example')).toBeNull();
    expect(referrerHost('not a url', 'me.example')).toBeNull();
  });
});

describe('sender', () => {
  const beacon = vi.fn<(url: string, body: Blob) => boolean>();
  const load = async (address = '/') => {
    vi.resetModules();
    window.history.replaceState(null, '', address);
    const { analytics } = await import('./analytics');
    analytics.start();
    return analytics;
  };
  const sent = async () => (await Promise.all(beacon.mock.calls.map(async ([, body]) => JSON.parse(await body.text()).events))).flat();

  beforeEach(() => {
    beacon.mockReset().mockReturnValue(true);
    Object.assign(navigator, { sendBeacon: beacon });
    Object.defineProperty(navigator, 'doNotTrack', { value: null, configurable: true });
    Object.defineProperty(navigator, 'globalPrivacyControl', { value: undefined, configurable: true });
  });
  afterEach(() => vi.useRealTimers());

  it('marks only the first page view as a visit and repeats the attribution', async () => {
    const analytics = await load('/?utm_source=cv');
    analytics.pageView('/', 'en');
    analytics.pageView('/', 'en');
    analytics.pageView('/recruiter', 'en');
    analytics.flush();
    const events = await sent();
    expect(events.map((e) => [e.path, e.visit, e.source])).toEqual([['/', true, 'cv'], ['/recruiter', false, 'cv']]);
    expect(new Set(events.map((e) => e.id)).size).toBe(2);
  });

  it('removes campaign labels from the address and keeps the rest', async () => {
    await load('/recruiter?utm_source=cv&campaign=app-1&force3d#contact');
    expect(window.location.search).toBe('?force3d=');
    expect(window.location.hash).toBe('#contact');
  });

  it('counts a section or a tool once per page load', async () => {
    const analytics = await load();
    analytics.sectionView('work');
    analytics.sectionView('work');
    analytics.once('graph_interaction');
    analytics.once('graph_interaction');
    analytics.flush();
    expect(await sent()).toHaveLength(2);
  });

  it.each([{ doNotTrack: '1' }, { globalPrivacyControl: true }])('sends nothing when the browser asks not to: %o', async (signal) => {
    for (const [key, value] of Object.entries(signal)) Object.defineProperty(navigator, key, { value, configurable: true });
    const analytics = await load();
    analytics.pageView('/', 'en');
    analytics.flush();
    expect(beacon).not.toHaveBeenCalled();
  });

  it('survives a browser that blocks both ways of sending', async () => {
    beacon.mockImplementation(() => {
      throw new Error('blocked');
    });
    const analytics = await load();
    analytics.pageView('/', 'en');
    expect(() => analytics.flush()).not.toThrow();
  });
});
