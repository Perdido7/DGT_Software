import { useEffect, type ReactNode } from 'react';

import { useVisible } from '@/hooks/use-media';
import { analytics } from '@/lib/analytics';
import { cn } from '@/lib/utils';

interface Props {
  id: string;
  title: string;
  intro?: string;
  aside?: ReactNode;
  className?: string;
  children: ReactNode;
}

export function Section({ id, title, intro, aside, className, children }: Props) {
  // Counted when the section crosses the middle of the screen, not when its edge appears.
  const [ref, visible] = useVisible<HTMLElement>('-45% 0px -45% 0px');
  useEffect(() => {
    if (visible) analytics.sectionView(id);
  }, [visible, id]);

  return (
    <section ref={ref} id={id} aria-labelledby={`${id}-title`} className={cn('py-20 sm:py-28', className)}>
      <div className="shell">
        <div className="mb-10 flex flex-wrap items-end justify-between gap-x-10 gap-y-5 sm:mb-14">
          <div className="max-w-3xl">
            <h2 id={`${id}-title`} className="text-section">
              {title}
            </h2>
            {intro && <p className="text-lead mt-4 max-w-2xl text-muted-foreground">{intro}</p>}
          </div>
          {aside}
        </div>
        {children}
      </div>
    </section>
  );
}
