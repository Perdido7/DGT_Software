import { CheckIcon, CopyIcon } from 'lucide-react';
import { useState } from 'react';

import { useBundle } from '@/app/bundle';
import { Button } from '@/components/atoms/button';
import { Section } from '@/components/atoms/section';
import { CvTable } from '@/components/molecules/cv-table';
import { analytics } from '@/lib/analytics';

export function Contact() {
  const { ui, content } = useBundle();
  const { contact } = content.profile;
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    analytics.once('contact_click', 'email');
    try {
      await navigator.clipboard.writeText(contact.email);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard access denied: the address is still visible and selectable.
    }
  };

  return (
    <Section id="contact" title={ui.contact.title} intro={ui.contact.text} className="border-t">
      <div className="grid gap-x-16 gap-y-14 lg:grid-cols-2">
        <div>
          <a
            href={`mailto:${contact.email}`}
            onClick={() => analytics.once('contact_click', 'email')}
            className="link text-[clamp(1.15rem,0.7rem+1.9vw,1.75rem)] font-semibold tracking-tight break-all"
          >
            {contact.email}
          </a>
          <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3">
            <Button variant="outline" size="lg" onClick={copy}>
              {copied ? <CheckIcon data-icon="inline-start" /> : <CopyIcon data-icon="inline-start" />}
              <span aria-live="polite">{copied ? ui.contact.copied : ui.contact.copy}</span>
            </Button>
            {contact.linkedin && (
              <a className="link" href={contact.linkedin} rel="noopener" onClick={() => analytics.track('link_click', 'linkedin')}>
                {ui.contact.linkedin}
              </a>
            )}
            {contact.github && (
              <a className="link" href={contact.github} rel="noopener" onClick={() => analytics.track('link_click', 'github')}>
                {ui.contact.github}
              </a>
            )}
          </div>
          <p className="mt-8 text-muted-foreground">{content.profile.cooperation.join('. ')}.</p>
        </div>
        <CvTable />
      </div>
    </Section>
  );
}
