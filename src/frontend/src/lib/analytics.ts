export type EventType =
  | 'page_view' | 'section_view' | 'cv_download' | 'contact_click' | 'link_click' | 'playground_interaction' | 'graph_interaction';

interface AnalyticsEvent {
  id: string;
  type: EventType;
  path: string;
  lang: string;
  visit: boolean;
  target: string | null;
  source: string | null;
  medium: string | null;
  campaign: string | null;
  referrer: string | null;
}

const ENDPOINT = '/api/analytics/events';
const LABEL = /^[a-z0-9][a-z0-9_-]{0,39}$/;

export const normalizeLabel = (value: string | null) => {
  const label = value?.trim().toLowerCase() ?? '';
  return LABEL.test(label) ? label : null;
};

/** Host name only. A full referring address can contain personal data, so it never leaves the browser. */
export function referrerHost(referrer: string, ownHost: string) {
  try {
    const { hostname } = new URL(referrer);
    return hostname && hostname !== ownHost ? hostname : null;
  } catch {
    return null;
  }
}

const CAMPAIGN_PARAMS = ['utm_source', 'utm_medium', 'utm_campaign', 'campaign'];

export function readAttribution(url: URL, referrer: string) {
  const get = (name: string) => normalizeLabel(url.searchParams.get(name));
  return {
    source: get('utm_source'),
    medium: get('utm_medium'),
    campaign: get('campaign') ?? get('utm_campaign'),
    referrer: referrerHost(referrer, url.hostname),
  };
}

/**
 * Anonymous, cookieless event sender. Attribution and state live in memory and end with the page.
 * Every failure is ignored on purpose: the site must work the same without analytics.
 */
class Analytics {
  #queue: AnalyticsEvent[] = [];
  #timer: ReturnType<typeof setTimeout> | undefined;
  #attribution: ReturnType<typeof readAttribution> | undefined;
  #enabled = false;
  #firstView = true;
  #page = { path: '/', lang: 'en' };
  #seen = new Set<string>();

  start() {
    if (this.#attribution) return;
    const url = new URL(window.location.href);
    this.#attribution = readAttribution(url, document.referrer);
    const signals = navigator as Navigator & { globalPrivacyControl?: boolean };
    this.#enabled = import.meta.env.VITE_ANALYTICS !== 'off' && navigator.doNotTrack !== '1' && !signals.globalPrivacyControl;

    // Without the labels, an address copied from the browser is not counted under someone else's campaign.
    if (CAMPAIGN_PARAMS.some((p) => url.searchParams.has(p))) {
      for (const p of CAMPAIGN_PARAMS) url.searchParams.delete(p);
      window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash);
    }
    document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && this.flush());
    window.addEventListener('pagehide', () => this.flush());
  }

  pageView(path: string, lang: string) {
    if (!this.#firstView && this.#page.path === path && this.#page.lang === lang) return;
    this.#page = { path, lang };
    this.track('page_view', null, this.#firstView);
    this.#firstView = false;
  }

  /** Counted once per page load. */
  sectionView(section: string) {
    if (this.#seen.has(section)) return;
    this.#seen.add(section);
    this.track('section_view', section);
  }

  /** Repeated use of the same control counts once per page load, so numbers describe interest, not clicking speed. */
  once(type: EventType, target: string | null = null) {
    const key = `${type}:${target}`;
    if (this.#seen.has(key)) return;
    this.#seen.add(key);
    this.track(type, target);
  }

  track(type: EventType, target: string | null = null, visit = false) {
    if (!this.#enabled || !this.#attribution) return;
    this.#queue.push({ id: crypto.randomUUID(), type, ...this.#page, visit, target, ...this.#attribution });
    if (this.#queue.length >= 10) this.flush();
    else this.#timer ??= setTimeout(() => this.flush(), 1200);
  }

  flush() {
    clearTimeout(this.#timer);
    this.#timer = undefined;
    if (this.#queue.length === 0) return;
    const body = JSON.stringify({ events: this.#queue.splice(0) });
    try {
      if (navigator.sendBeacon?.(ENDPOINT, new Blob([body], { type: 'application/json' }))) return;
      void fetch(ENDPOINT, { method: 'POST', body, keepalive: true, headers: { 'Content-Type': 'application/json' } }).catch(() => {});
    } catch {
      // Blocked or unsupported: nothing to do.
    }
  }
}

export const analytics = new Analytics();
