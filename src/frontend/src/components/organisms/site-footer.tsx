import { Link } from 'react-router';

import { useBundle, useHref } from '@/app/bundle';
import { analytics } from '@/lib/analytics';

export function SiteFooter() {
  const { ui, content } = useBundle();
  const { repository } = content.profile.contact;
  const href = useHref();
  return (
    <footer className="border-t py-8 text-sm text-muted-foreground">
      <div className="shell flex flex-wrap gap-x-8 gap-y-3">
        <p className="mr-auto">{ui.footer.note}</p>
        <Link className="link" to={href('/work/this-platform')}>
          {ui.footer.architecture}
        </Link>
        {repository && (
          <a className="link" href={repository} rel="noopener" onClick={() => analytics.track('link_click', 'repository')}>
            {ui.footer.source}
          </a>
        )}
        <Link className="link" to={href('/privacy')}>
          {ui.footer.privacy}
        </Link>
      </div>
    </footer>
  );
}
