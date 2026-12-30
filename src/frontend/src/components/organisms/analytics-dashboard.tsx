import { DownloadIcon, FileTextIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';

import { Button, buttonVariants } from '@/components/atoms/button';
import { Input } from '@/components/atoms/input';
import { Skeleton } from '@/components/atoms/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/atoms/tabs';
import { ToggleGroup, ToggleGroupItem } from '@/components/atoms/toggle-group';
import { AttributionTable } from '@/components/molecules/attribution-table';
import { BarList } from '@/components/molecules/bar-list';
import { RangePicker } from '@/components/molecules/range-picker';
import { CampaignBuilder } from '@/components/organisms/campaign-builder';
import { TrafficChart, type Metric } from '@/components/organisms/traffic-chart';
import { change, defaultInterval, fetchDashboard, lastDays, presets, rangeError, type Dashboard, type DateRange, type Interval, type Totals } from '@/lib/admin';
import { formatCount, formatDay } from '@/lib/format';
import { cn } from '@/lib/utils';

const kpis: { key: keyof Totals; label: string; metric?: Metric }[] = [
  { key: 'visits', label: 'Visits', metric: 'visits' },
  { key: 'pageViews', label: 'Page views', metric: 'pageViews' },
  { key: 'interactions', label: 'Interactions', metric: 'interactions' },
  { key: 'recruiterViews', label: 'Recruiter page' },
  { key: 'cvDownloads', label: 'CV downloads' },
  { key: 'contactClicks', label: 'E-mail clicks' },
];
const funnelLabels: Record<string, string> = { landing: 'Home page viewed', roadmap: 'Career roadmap reached', cv_download: 'CV downloaded', contact: 'E-mail address used' };
const contactLabels: Record<string, string> = { email: 'E-mail', linkedin: 'LinkedIn', github: 'GitHub', repository: 'Source code' };
const languageLabels: Record<string, string> = { en: 'English', pl: 'Polish' };

const cvLabel = (key: string) => {
  const [kind, language = '', format = ''] = key.split('-');
  return `${kind === 'ats' ? 'ATS' : 'Designed'} CV, ${languageLabels[language] ?? language}, ${format.toUpperCase()}`;
};

export function AnalyticsDashboard({ onUnauthorized }: { onUnauthorized: (status: number) => void }) {
  const [params, setParams] = useSearchParams();
  const { range, preset } = readRange(params);
  const [picked, setPicked] = useState<Interval | null>(null);
  const [metric, setMetric] = useState<Metric>('visits');
  const interval = picked ?? defaultInterval(range);
  const { data, error, loading, retry } = useDashboard(range, interval, onUnauthorized);
  const active = kpis.find((k) => k.metric === metric)!;

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
        <div>
          <h1 className="text-section">Analytics</h1>
          {data && (
            <p className="tabular mt-2 text-muted-foreground">
              Visits today {formatCount(data.summary.quick.today)}, last 7 days {formatCount(data.summary.quick.last7Days)}, last 30 days {formatCount(data.summary.quick.last30Days)}
            </p>
          )}
        </div>
        <RangePicker
          range={range}
          preset={preset}
          onPreset={(id) => {
            setPicked(null);
            setParams({ range: id });
          }}
          onCustom={(r) => {
            setPicked(null);
            setParams({ from: r.from, to: r.to });
          }}
        />
      </div>

      {error && (
        <div role="alert" className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-lg border border-failure/50 px-5 py-4">
          <p>The numbers could not be loaded. {error}</p>
          <Button variant="outline" size="lg" onClick={retry}>
            Try again
          </Button>
        </div>
      )}

      {!data && loading && <LoadingState />}

      {data && (
        <div className={cn('transition-opacity', loading && 'opacity-60')} aria-busy={loading}>
          <div className="mt-8 rounded-xl border bg-card">
            <dl className="grid grid-cols-2 overflow-hidden border-b sm:grid-cols-3 lg:grid-cols-6">
              {kpis.map((k) => (
                <Kpi key={k.key} label={k.label} value={data.summary.totals[k.key]} previous={data.summary.previous[k.key]} active={k.metric === metric} {...(k.metric && { onSelect: () => setMetric(k.metric!) })} />
              ))}
            </dl>
            <div className="p-4 sm:p-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-base">
                  {active.label}, {formatDay(range.from)} to {formatDay(range.to)}
                </h2>
                <ToggleGroup aria-label="Group by" variant="outline" value={[interval]} onValueChange={([v]: string[]) => v && setPicked(v as Interval)}>
                  {(['day', 'week', 'month'] as const).map((i) => (
                    <ToggleGroupItem key={i} value={i} className="h-8 px-2.5 capitalize">
                      {i}
                    </ToggleGroupItem>
                  ))}
                </ToggleGroup>
              </div>
              {data.summary.totals.pageViews === 0 ? (
                <div className="grid h-72 place-items-center text-center">
                  <p className="max-w-sm text-muted-foreground">No visits in this period. Choose a longer one, or create a link below and share it.</p>
                </div>
              ) : (
                <TrafficChart points={data.timeline.points} metric={metric} label={active.label} interval={data.timeline.interval} />
              )}
            </div>
          </div>

          <div className="mt-12 grid gap-x-12 gap-y-12 lg:grid-cols-2">
            <section className="min-w-0">
              <h2 className="text-2xl">Where visits come from</h2>
              <Tabs defaultValue="sources" className="mt-4">
                <TabsList>
                  <TabsTrigger value="sources">Sources</TabsTrigger>
                  <TabsTrigger value="referrers">Referring sites</TabsTrigger>
                  <TabsTrigger value="mediums">Mediums</TabsTrigger>
                </TabsList>
                {(['sources', 'referrers', 'mediums'] as const).map((tab) => (
                  <TabsContent key={tab} value={tab}>
                    <AttributionTable caption={tab} column={{ sources: 'Source', referrers: 'Site', mediums: 'Medium' }[tab]} rows={data.sources[tab]} empty="Nothing recorded in this period." />
                  </TabsContent>
                ))}
              </Tabs>
            </section>
            <section className="min-w-0">
              <h2 className="text-2xl">Campaigns</h2>
              <div className="mt-4">
                <AttributionTable caption="Campaigns" column="Campaign" rows={data.campaigns.campaigns} empty="No visit used a campaign link in this period. You can create one below." />
              </div>
            </section>
          </div>

          <div className="mt-14 border-t pt-10">
            <h2 className="text-2xl">What visitors looked at</h2>
            <div className="mt-6 grid gap-x-12 gap-y-10 md:grid-cols-2 xl:grid-cols-3">
              <BarList title="Pages" rows={data.summary.pages} empty="No page views." />
              <BarList title="Sections" rows={data.summary.sections} empty="No section was scrolled into view." label={(k) => sectionLabels[k] ?? k} />
              <BarList title="Playground" rows={data.summary.playground} empty="Nobody used the playground." label={(k) => scenarioLabels[k] ?? k} />
              <BarList title="CV downloads" rows={data.summary.cvDownloads} empty="No downloads." label={cvLabel} />
              <BarList title="Contact" rows={data.summary.contacts} empty="No clicks." label={(k) => contactLabels[k] ?? k} />
              <BarList title="Language" rows={data.summary.languages} empty="No page views." label={(k) => languageLabels[k] ?? k} />
            </div>
          </div>

          <div className="mt-14 grid gap-x-12 gap-y-10 border-t pt-10 lg:grid-cols-2">
            <BarList title="Approximate funnel" rows={data.summary.funnel.map((f) => ({ key: f.step, count: f.count }))} empty="" label={(k) => funnelLabels[k] ?? k} note="Four independent counters side by side. The site cannot follow one person from step to step, so a later step can be larger than an earlier one." />
            <Exports range={range} />
          </div>
        </div>
      )}
      <div className="mt-14 border-t pt-10">
        <CampaignBuilder />
      </div>
      <p className="mt-14 max-w-prose text-sm text-muted-foreground">
        All days are in UTC. A visit is one load of the site, so a reload counts again and the same person can appear many times. Script blockers lower the numbers and unknown bots raise them.
      </p>
    </>
  );
}

const sectionLabels: Record<string, string> = {
  hero: 'Opening', skills: 'Skills', roadmap: 'Career roadmap', work: 'Case studies', practice: 'How I work', contact: 'Contact',
  experience: 'Experience in detail', areas: 'Areas of practice', model: 'System model', playground: 'Playground', technology: 'Technology map',
};
const scenarioLabels: Record<string, string> = {
  'event-driven': 'Event-driven orders', 'circuit-breaker': 'Circuit breaker', 'cache-aside': 'Cache-aside', autoscaling: 'Scale to zero', 'gateway-routing': 'Gateway and canary release',
};

function readRange(params: URLSearchParams): { range: DateRange; preset: string | null } {
  const custom = { from: params.get('from') ?? '', to: params.get('to') ?? '' };
  if (!rangeError(custom)) return { range: custom, preset: null };
  const preset = presets.find((p) => p.id === params.get('range')) ?? presets[2];
  return { range: lastDays(preset.days), preset: preset.id };
}

function useDashboard({ from, to }: DateRange, interval: Interval, onUnauthorized: (status: number) => void) {
  const [attempt, setAttempt] = useState(0);
  const request = [from, to, interval, attempt].join();
  // The previous numbers stay on screen until the answer for the current request arrives.
  const [result, setResult] = useState<{ request: string; data: Dashboard | null; error: string | null }>({ request: '', data: null, error: null });
  const loading = result.request !== request;
  useEffect(() => {
    const controller = new AbortController();
    fetchDashboard({ from, to }, interval, controller.signal)
      .then((data) => setResult({ request, data, error: null }))
      .catch((e: Error & { status?: number }) => {
        if (controller.signal.aborted) return;
        if (e.status === 401 || e.status === 403) onUnauthorized(e.status);
        else setResult((r) => ({ ...r, request, error: e.status ? e.message : 'Check the connection.' }));
      });
    return () => controller.abort();
  }, [from, to, interval, request, onUnauthorized]);
  return { data: result.data, error: loading ? null : result.error, loading, retry: () => setAttempt((n) => n + 1) };
}

function Kpi({ label, value, previous, active, onSelect }: { label: string; value: number; previous: number; active: boolean; onSelect?: () => void }) {
  const percent = change(value, previous);
  const title = `Previous period: ${formatCount(previous)}`;
  return (
    <div className={cn('relative -mr-px -mb-px border-r border-b px-4 py-4 sm:px-5', active && 'bg-accent', onSelect && 'transition-colors hover:bg-accent')}>
      <dt className="text-sm text-muted-foreground">
        {onSelect ? (
          <button type="button" aria-pressed={active} onClick={onSelect} className="text-left after:absolute after:inset-0">
            {label}
          </button>
        ) : (
          label
        )}
      </dt>
      <dd className="mt-1 flex flex-wrap items-baseline gap-x-2" title={title}>
        <span className="tabular text-2xl font-semibold tracking-tight">{formatCount(value)}</span>
        <span className="tabular text-sm text-muted-foreground">
          {percent === null ? (previous === value ? '' : 'new') : `${percent > 0 ? '+' : percent < 0 ? '−' : ''}${Math.abs(percent)}%`}
          <span className="sr-only">, {title}</span>
        </span>
      </dd>
    </div>
  );
}

function Exports({ range }: { range: DateRange }) {
  const [month, setMonth] = useState(range.to.slice(0, 7));
  return (
    <section>
      <h3 className="text-base">Export</h3>
      <div className="mt-4 space-y-5">
        <div>
          <a className={buttonVariants({ variant: 'outline', size: 'lg' })} href={`/api/admin/analytics/export?from=${range.from}&to=${range.to}`} download>
            <DownloadIcon data-icon="inline-start" />
            Download CSV
          </a>
          <p className="mt-2 text-sm text-muted-foreground">Daily counters for the chosen period.</p>
        </div>
        <div>
          <div className="flex flex-wrap gap-2">
            <Input type="month" aria-label="Report month" className="h-9 w-42" value={month} onChange={(e) => setMonth(e.target.value)} />
            <a className={cn(buttonVariants({ variant: 'outline', size: 'lg' }), !month && 'pointer-events-none opacity-50')} aria-disabled={!month} href={`/api/admin/analytics/report?month=${month}`} download>
              <FileTextIcon data-icon="inline-start" />
              Monthly report
            </a>
          </div>
          <p className="mt-2 text-sm text-muted-foreground">One HTML file. Open it and print to get a PDF.</p>
        </div>
      </div>
    </section>
  );
}

function LoadingState() {
  return (
    <div className="mt-8" role="status">
      <span className="sr-only">Loading the numbers</span>
      <Skeleton className="h-104 w-full rounded-xl" />
      <div className="mt-12 grid gap-12 lg:grid-cols-2">
        <Skeleton className="h-60" />
        <Skeleton className="h-60" />
      </div>
    </div>
  );
}
