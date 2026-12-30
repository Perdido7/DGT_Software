import { CheckIcon, CopyIcon, ShuffleIcon } from 'lucide-react';
import { useId, useState } from 'react';

import { siteUrl } from '@/app/pages';
import { Button } from '@/components/atoms/button';
import { Input } from '@/components/atoms/input';
import { Label } from '@/components/atoms/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/atoms/select';
import { campaignUrl, labelProblem, neutralCampaignId } from '@/lib/admin';

const pages: Record<string, string> = {
  '/recruiter': 'Recruiter page, English',
  '/pl/recruiter': 'Recruiter page, Polish',
  '/': 'Home page, English',
  '/pl': 'Home page, Polish',
};
const suggestions = {
  source: ['linkedin', 'cv', 'email', 'github', 'job-board'],
  medium: ['profile', 'message', 'pdf', 'post', 'application'],
};

export function CampaignBuilder() {
  const [path, setPath] = useState('/recruiter');
  const [source, setSource] = useState('linkedin');
  const [medium, setMedium] = useState('message');
  const [campaign, setCampaign] = useState('');
  const [copied, setCopied] = useState(false);
  const id = useId();

  const fields = [
    { name: 'source', label: 'Source', value: source, set: setSource, options: suggestions.source },
    { name: 'medium', label: 'Medium', value: medium, set: setMedium, options: suggestions.medium },
  ] as const;
  const campaignProblem = labelProblem(campaign);
  const valid = Boolean(source) && [source, medium, campaign].every((v) => !labelProblem(v));
  const link = campaignUrl({ origin: siteUrl ?? window.location.origin, path, source, medium, campaign });

  const copy = async () => {
    await navigator.clipboard.writeText(link);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <section aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`} className="text-2xl">
        Campaign link
      </h2>
      <p className="mt-2 max-w-prose text-muted-foreground">
        A link for one place where you share the site. It counts everyone who opens it and never shows who they are. Keep names, companies and e-mail addresses out of it: use a neutral identifier and note its meaning somewhere private.
      </p>
      <div className="mt-6 grid gap-x-5 gap-y-5 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-2">
          <Label htmlFor={`${id}-page`}>Page</Label>
          <Select value={path} onValueChange={(v) => v && setPath(v)} items={pages}>
            <SelectTrigger id={`${id}-page`} className="h-9 w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(pages).map(([value, label]) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {fields.map((f) => {
          const problem = f.name === 'source' && !f.value ? 'A source is required.' : labelProblem(f.value);
          return (
            <div key={f.name} className="space-y-2">
              <Label htmlFor={`${id}-${f.name}`}>{f.label}</Label>
              <Input id={`${id}-${f.name}`} className="h-9" value={f.value} list={`${id}-${f.name}-list`} aria-invalid={Boolean(problem)} aria-describedby={`${id}-${f.name}-hint`} onChange={(e) => f.set(e.target.value.trim().toLowerCase())} />
              <datalist id={`${id}-${f.name}-list`}>
                {f.options.map((o) => (
                  <option key={o} value={o} />
                ))}
              </datalist>
              <p id={`${id}-${f.name}-hint`} className="text-sm text-failure empty:hidden">
                {problem}
              </p>
            </div>
          );
        })}
        <div className="space-y-2">
          <Label htmlFor={`${id}-campaign`}>Campaign, optional</Label>
          <div className="flex gap-2">
            <Input id={`${id}-campaign`} className="h-9" value={campaign} aria-invalid={Boolean(campaignProblem)} aria-describedby={`${id}-campaign-hint`} onChange={(e) => setCampaign(e.target.value.trim().toLowerCase())} />
            <Button variant="outline" size="icon-lg" aria-label="Generate a neutral identifier" title="Generate a neutral identifier" onClick={() => setCampaign(neutralCampaignId())}>
              <ShuffleIcon />
            </Button>
          </div>
          <p id={`${id}-campaign-hint`} className="text-sm text-failure empty:hidden">
            {campaignProblem}
          </p>
        </div>
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-3 rounded-lg border bg-card p-3 pl-4">
        <output className={valid ? 'min-w-0 flex-1 text-sm break-all' : 'min-w-0 flex-1 text-sm text-muted-foreground'}>{valid ? link : 'Correct the marked fields to get the link.'}</output>
        <Button size="lg" disabled={!valid} onClick={() => void copy()}>
          {copied ? <CheckIcon data-icon="inline-start" /> : <CopyIcon data-icon="inline-start" />}
          {copied ? 'Copied' : 'Copy link'}
        </Button>
      </div>
    </section>
  );
}
