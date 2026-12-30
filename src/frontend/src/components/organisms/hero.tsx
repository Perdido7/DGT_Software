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
  const { identity, experienceLabel, availability } = content.profile;
  const { opening } = content.practice;
  const [ref, visible] = useVisible<HTMLElement>();
  useEffect(() => {
    if (visible) analytics.sectionView('hero');
  }, [visible]);

  return (
    <section ref={ref} id="hero" className="overflow-clip">
      <div className="shell grid items-center gap-x-16 gap-y-7 pt-7 pb-14 sm:pt-12 lg:min-h-[min(46rem,calc(100svh-4rem))] lg:grid-cols-[minmax(0,1fr)_minmax(0,21rem)] lg:py-10 xl:gap-x-24">
        <div>
          <h1 className="text-display">
            {identity.fullName.split(' ').map((part) => (
              <span key={part} className="block">
                {part}{' '}
              </span>
            ))}
          </h1>
          <p className="mt-5 text-xl font-semibold tracking-tight">{identity.headline}</p>
          <p className="text-muted-foreground">{experienceLabel}</p>
          <p className="text-lead mt-5 max-w-2xl text-pretty">{opening.lead}</p>
          <p className="mt-4 max-w-2xl text-pretty">{opening.path}</p>
          <p className="mt-3 max-w-2xl text-pretty text-muted-foreground">{opening.projects}</p>
          {availability && <p className="mt-4">{availability}</p>}
          <div className="mt-7 flex flex-wrap items-center gap-2.5">
            <CvMenu />
            <a href="#contact" className={buttonVariants({ variant: 'outline', size: 'lg' })}>
              {ui.hero.contact}
              <ArrowRightIcon data-icon="inline-end" />
            </a>
            <ProfileLinks className={buttonVariants({ variant: 'ghost', size: 'lg' })} />
          </div>
          <a href="#skills" className="link mt-7 inline-flex items-center gap-2 font-medium text-brand max-lg:hidden">
            {ui.hero.next}
            <ArrowDownIcon className="size-4" aria-hidden="true" />
          </a>
        </div>
        <div className="relative w-32 max-lg:order-first sm:w-56 lg:w-full">
          <Portrait sizes={heroPortraitSizes} />
          <Branch className="absolute -bottom-1 -left-16 w-22 -rotate-38 max-lg:left-auto max-lg:-right-12 sm:w-36 sm:max-lg:-right-16 max-lg:-scale-x-100 max-lg:rotate-38 lg:-bottom-14 lg:-left-32 lg:w-60" />
        </div>
      </div>
    </section>
  );
}
