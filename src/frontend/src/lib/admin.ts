export interface Totals {
  visits: number;
  pageViews: number;
  interactions: number;
  landingViews: number;
  recruiterViews: number;
  cvDownloads: number;
  contactClicks: number;
  linkClicks: number;
  playgroundInteractions: number;
}
export interface KeyCount {
  key: string;
  count: number;
}
export interface AttributionRow {
  key: string;
  visits: number;
  cvDownloads: number;
  contactClicks: number;
}
export interface Summary {
  from: string;
  to: string;
  totals: Totals;
  previous: Totals;
  quick: { today: number; last7Days: number; last30Days: number };
  pages: KeyCount[];
  sections: KeyCount[];
  cvDownloads: KeyCount[];
  contacts: KeyCount[];
  playground: KeyCount[];
  languages: KeyCount[];
  funnel: { step: string; count: number }[];
}
export interface TimelinePoint {
  date: string;
  visits: number;
  pageViews: number;
  interactions: number;
}
export type Interval = 'day' | 'week' | 'month';
export interface AdminProfile {
  name: string;
  authMode: 'entra' | 'development';
}
export interface Dashboard {
  summary: Summary;
  timeline: { interval: Interval; points: TimelinePoint[] };
  sources: { sources: AttributionRow[]; mediums: AttributionRow[]; referrers: AttributionRow[] };
  campaigns: { campaigns: AttributionRow[] };
}

export class ApiError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function get<T>(path: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(`/api/admin/${path}`, { signal, headers: { Accept: 'application/json' } });
  if (response.ok) return (await response.json()) as T;
  const problem = (await response.json().catch(() => null)) as { detail?: string } | null;
  throw new ApiError(response.status, problem?.detail ?? `The server answered with status ${response.status}.`);
}

export const fetchProfile = (signal: AbortSignal) => get<AdminProfile>('me', signal);

export async function fetchDashboard({ from, to }: DateRange, interval: Interval, signal: AbortSignal): Promise<Dashboard> {
  const query = new URLSearchParams({ from, to }).toString();
  const [summary, timeline, sources, campaigns] = await Promise.all([
    get<Summary>(`analytics/summary?${query}`, signal),
    get<Dashboard['timeline']>(`analytics/timeline?${query}&interval=${interval}`, signal),
    get<Dashboard['sources']>(`analytics/sources?${query}`, signal),
    get<Dashboard['campaigns']>(`analytics/campaigns?${query}`, signal),
  ]);
  return { summary, timeline, sources, campaigns };
}

export interface DateRange {
  from: string;
  to: string;
}
export const presets = [
  { id: 'today', label: 'Today', days: 1 },
  { id: '7d', label: '7 days', days: 7 },
  { id: '30d', label: '30 days', days: 30 },
  { id: '90d', label: '90 days', days: 90 },
  { id: '12m', label: '12 months', days: 365 },
] as const;
export const MAX_DAYS = 400;

const DAY = 86_400_000;
const iso = (time: number) => new Date(time).toISOString().slice(0, 10);

/** The last `days` days including today. The server counts in UTC, so the dashboard does too. */
export const lastDays = (days: number, now = Date.now()): DateRange => ({ from: iso(now - (days - 1) * DAY), to: iso(now) });

export const daysIn = ({ from, to }: DateRange) => Math.round((Date.parse(to) - Date.parse(from)) / DAY) + 1;

export function rangeError(range: DateRange) {
  if (!range.from || !range.to) return 'Choose both dates.';
  const days = daysIn(range);
  if (!(days >= 1)) return 'The first date must not be after the last one.';
  if (days > MAX_DAYS) return `Choose at most ${MAX_DAYS} days.`;
  return null;
}

export const defaultInterval = (range: DateRange): Interval => {
  const days = daysIn(range);
  return days <= 45 ? 'day' : days <= 190 ? 'week' : 'month';
};

/** Relative change in percent. There is no meaningful percentage when the earlier period was empty. */
export const change = (current: number, previous: number) => (previous === 0 ? null : Math.round(((current - previous) / previous) * 100));

export const LABEL_RULE = /^[a-z0-9][a-z0-9_-]{0,39}$/;

export interface CampaignLink {
  origin: string;
  path: string;
  source: string;
  medium: string;
  campaign: string;
}
export function campaignUrl({ origin, path, source, medium, campaign }: CampaignLink) {
  const query = new URLSearchParams();
  if (source) query.set('utm_source', source);
  if (medium) query.set('utm_medium', medium);
  if (campaign) query.set('utm_campaign', campaign);
  return `${origin}${path}${query.size ? `?${query}` : ''}`;
}

/** An identifier with no meaning outside the owner's own notes. */
export function neutralCampaignId(now = new Date(), random = crypto.getRandomValues(new Uint8Array(3))) {
  const suffix = [...random].map((b) => (b % 36).toString(36)).join('');
  return `app-${now.toISOString().slice(0, 7)}-${suffix}`;
}

export function labelProblem(value: string) {
  if (!value || LABEL_RULE.test(value)) return null;
  if (value.includes('@')) return 'Never put an e-mail address in a link. Use a neutral identifier.';
  return 'Use lower-case letters, digits, hyphens and underscores, up to 40 characters.';
}
