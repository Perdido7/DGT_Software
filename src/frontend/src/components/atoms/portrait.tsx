import jpg480 from '@/assets/portrait-480.jpg';
import { useUi } from '@/app/bundle';
import { portraitAvif, portraitWebp } from '@/lib/portrait';
import { cn } from '@/lib/utils';

/** `sizes` is the width of the picture on the page, so that the browser can choose the smallest sufficient file. */
export function Portrait({ sizes, className }: { sizes: string; className?: string }) {
  const ui = useUi();
  return (
    <picture>
      <source type="image/avif" sizes={sizes} srcSet={portraitAvif} />
      <source type="image/webp" sizes={sizes} srcSet={portraitWebp} />
      <img src={jpg480} width={780} height={975} alt={ui.hero.photoAlt} fetchPriority="high" className={cn('h-auto w-full rounded-xl', className)} />
    </picture>
  );
}
