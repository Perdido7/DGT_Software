import { Link } from 'react-router';

import { useHref, useUi } from '@/app/bundle';
import { buttonVariants } from '@/components/atoms/button';

export function NotFoundPage() {
  const ui = useUi();
  const href = useHref();
  return (
    <div className="shell py-32">
      <h1 className="text-section">{ui.notFound.title}</h1>
      <p className="text-lead mt-4 text-muted-foreground">{ui.notFound.text}</p>
      <Link to={href('/')} className={buttonVariants({ size: 'lg', className: 'mt-8' })}>
        {ui.notFound.home}
      </Link>
    </div>
  );
}
