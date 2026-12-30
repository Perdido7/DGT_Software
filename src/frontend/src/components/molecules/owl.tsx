import { useVisible } from '@/hooks/use-media';
import { cn } from '@/lib/utils';

/**
 * An owl with glasses. Decoration only. The box is 64 by 84 pixels, and the feet hold a branch 77 pixels below its top.
 * Head and eyelids are elements of their own, not parts of one drawing, so the compositor can move them without the
 * main thread. They move only while the owl is on the screen.
 */
export function Owl({ className }: { className?: string }) {
  const [ref, visible] = useVisible<HTMLDivElement>();
  return (
    <div ref={ref} aria-hidden="true" data-owl={visible ? 'awake' : 'still'} className={cn('owl pointer-events-none h-21 w-16', className)}>
      <svg viewBox="0 0 64 84" className="absolute inset-0 overflow-visible">
        <path d="M25 66H39L37 90Q32 93 27 90Z" fill="var(--owl-dark)" />
        <path d="M30 70V90M34 70V90" stroke="var(--owl-line)" strokeWidth=".8" />
        <path d="M32 24C50 24 57 41 55 56 53 70 43 78 32 78 21 78 11 70 9 56 7 41 14 24 32 24Z" fill="var(--owl)" />
        <path d="M32 38C43 38 48 47 47 58 46 69 39 76 32 76 25 76 18 69 17 58 16 47 21 38 32 38Z" fill="var(--owl-light)" />
        <path
          d="M23 49q2.5 5 5 0M30 49q2.5 5 5 0M37 49q2.5 5 5 0M26 56.5q2.5 5 5 0M33.5 56.5q2.5 5 5 0M23 64q2.5 5 5 0M30 64q2.5 5 5 0M37 64q2.5 5 5 0"
          fill="none"
          stroke="var(--owl)"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        <path d="M11 38C3 47 5 64 14 74 20 68 22 53 17 41ZM53 38C61 47 59 64 50 74 44 68 42 53 47 41Z" fill="var(--owl-dark)" />
        <path d="M9.5 52q4 4 8.5 2M10 60q3.5 4 7 2.5M54.5 52q-4 4-8.5 2M54 60q-3.5 4-7 2.5" fill="none" stroke="var(--owl-line)" strokeWidth="1.1" strokeLinecap="round" />
        <path d="M20.5 75v6M24.5 75.5v6.5M28.5 75.5v5.5M35.5 75.5v5.5M39.5 75.5v6.5M43.5 75v6" stroke="var(--owl-beak)" strokeWidth="3.4" strokeLinecap="round" />
      </svg>
      <div className="owl-head absolute inset-0">
        <svg viewBox="0 0 64 84" className="absolute inset-0 overflow-visible">
          <path d="M8 3C14 5 19 5 23 4 29 2 35 2 41 4 45 5 50 5 56 3 57 10 58 17 57 24 56 38 45 45 32 45 19 45 8 38 7 24 6 17 7 10 8 3Z" fill="var(--owl)" />
          <circle cx="21" cy="24" r="12.5" fill="var(--owl-light)" />
          <circle cx="43" cy="24" r="12.5" fill="var(--owl-light)" />
          <path d="M8 3C19 6 29 10 32 21 35 10 45 6 56 3 49 14 38 15 32 27 26 15 15 14 8 3Z" fill="var(--owl-dark)" />
          <circle cx="21" cy="24" r="7.3" fill="var(--owl-eye)" />
          <circle cx="43" cy="24" r="7.3" fill="var(--owl-eye)" />
          <circle cx="21.5" cy="24" r="4.5" fill="var(--owl-pupil)" />
          <circle cx="42.5" cy="24" r="4.5" fill="var(--owl-pupil)" />
          <circle cx="23.2" cy="22.2" r="1.5" fill="#fff" />
          <circle cx="44.2" cy="22.2" r="1.5" fill="#fff" />
          <path d="M32 28.5C30 30 29.2 31.5 29.5 33.5L32 38.5 34.5 33.5C34.8 31.5 34 30 32 28.5Z" fill="var(--owl-beak)" />
        </svg>
        <span className="owl-eye left-[13px]">
          <span className="owl-lid" />
        </span>
        <span className="owl-eye left-[35px]">
          <span className="owl-lid" />
        </span>
        <svg viewBox="0 0 64 84" className="absolute inset-0 overflow-visible">
          <g fill="none" stroke="var(--owl-frame)" strokeWidth="2.2">
            <circle cx="21" cy="24" r="9.6" fill="var(--owl-glass)" />
            <circle cx="43" cy="24" r="9.6" fill="var(--owl-glass)" />
            <path d="M30.3 22.5Q32 20.7 33.7 22.5M11.4 22.5L6.8 20.5M52.6 22.5L57.2 20.5" strokeLinecap="round" />
          </g>
          <path d="M15 20.5Q16.5 17.8 19.5 17M37 20.5Q38.5 17.8 41.5 17" fill="none" stroke="#fff" strokeOpacity=".75" strokeWidth="1.3" strokeLinecap="round" />
        </svg>
      </div>
    </div>
  );
}
