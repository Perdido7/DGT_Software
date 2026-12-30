import avif320 from '@/assets/portrait-320.avif';
import webp320 from '@/assets/portrait-320.webp';
import avif480 from '@/assets/portrait-480.avif';
import jpg480 from '@/assets/portrait-480.jpg';
import webp480 from '@/assets/portrait-480.webp';
import avif780 from '@/assets/portrait-780.avif';
import webp780 from '@/assets/portrait-780.webp';
import { useUi } from '@/app/bundle';
import { cn } from '@/lib/utils';

/** `sizes` is the width of the picture on the page, so that the browser can choose the smallest sufficient file. */
export function Portrait({ sizes, className }: { sizes: string; className?: string }) {
  const ui = useUi();
  return (
    <picture>
      <source type="image/avif" sizes={sizes} srcSet={`${avif320} 320w, ${avif480} 480w, ${avif780} 780w`} />
      <source type="image/webp" sizes={sizes} srcSet={`${webp320} 320w, ${webp480} 480w, ${webp780} 780w`} />
      <img src={jpg480} width={780} height={975} alt={ui.hero.photoAlt} fetchPriority="high" className={cn('h-auto w-full rounded-xl', className)} />
    </picture>
  );
}
