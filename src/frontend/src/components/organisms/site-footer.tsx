import { Link } from 'react-router';

import { useHref, useUi } from '@/app/bundle';

export function SiteFooter() {
  const ui = useUi();
  const href = useHref();
  return (
    <footer className="border-t py-8 text-sm text-muted-foreground">
      <div className="shell flex flex-wrap gap-x-8 gap-y-3">
        <p className="mr-auto">{ui.footer.note}</p>
        <Link className="link" to={href('/work/this-platform')}>
          {ui.footer.architecture}
        </Link>
        <Link className="link" to={href('/privacy')}>
          {ui.footer.privacy}
        </Link>
      </div>
    </footer>
  );
}
