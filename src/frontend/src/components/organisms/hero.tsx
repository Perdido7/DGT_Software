import { ArrowDownIcon, ArrowRightIcon } from 'lucide-react';
import { useEffect } from 'react';

import { useBundle } from '@/app/bundle';
import { buttonVariants } from '@/components/atoms/button';
import { Portrait } from '@/components/atoms/portrait';
import { Branch } from '@/components/molecules/branch';
import { CvMenu } from '@/components/molecules/cv-menu';
import { ProfileLinks } from '@/components/molecules/profile-links';
import { useVisible } from '@/hooks/use-media';
import { analytics } from '@/lib/analytics';
import { heroPortraitSizes } from '@/lib/portrait';

export function Hero() {
  const { ui, content } = useBundle();
  const { identity, valueProposition, experienceLabel, availability } = content.profile;
  const [ref, visible] = useVisible<HTMLElement>();
  useEffect(() => {
    if (visible) analytics.sectionView('hero');
  }, [visible]);

  return (
    <section ref={ref} id="hero" className="overflow-clip">
      <div className="shell grid items-center gap-x-16 gap-y-10 pt-10 pb-14 sm:pt-16 lg:min-h-[min(46rem,calc(100svh-4rem))] lg:grid-cols-[minmax(0,1fr)_minmax(0,21rem)] lg:py-16 xl:gap-x-24">
        <div>
          <h1 className="text-display">
            {identity.fullName.split(' ').map((part) => (
              <span key={part} className="block">
                {part}{' '}
              </span>
            ))}
          </h1>
          <p className="mt-6 text-xl font-semibold tracking-tight">{identity.headline}</p>
          <p className="mt-1 text-muted-foreground">{identity.positioning.join(', ')}</p>
          <p className="text-lead mt-6 max-w-xl">{valueProposition}</p>
          <p className="mt-3 text-muted-foreground">{experienceLabel}.</p>
          {availability && <p className="mt-4">{availability}</p>}
          <div className="mt-8 flex flex-wrap items-center gap-2.5">
            <CvMenu />
            <a href="#contact" className={buttonVariants({ variant: 'outline', size: 'lg' })}>
              {ui.hero.contact}
              <ArrowRightIcon data-icon="inline-end" />
            </a>
            <ProfileLinks className={buttonVariants({ variant: 'ghost', size: 'lg' })} />
          </div>
          <a href="#roadmap" className="link mt-10 inline-flex items-center gap-2 font-medium text-brand max-lg:hidden">
            {ui.hero.next}
            <ArrowDownIcon className="size-4" aria-hidden="true" />
          </a>
        </div>
        <div className="relative w-56 max-lg:order-first sm:w-64 lg:w-full">
          <Portrait sizes={heroPortraitSizes} />
          <Branch className="absolute -bottom-8 -left-16 w-36 -rotate-38 max-lg:left-auto max-lg:-right-16 max-lg:-scale-x-100 max-lg:rotate-38 lg:-bottom-14 lg:-left-32 lg:w-60" />
        </div>
      </div>
    </section>
  );
}
