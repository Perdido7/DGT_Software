import { cn } from '@/lib/utils';

/** Where the five leaflets grow, from the base of the twig to its tip: x, y, angle. Even steps, so that the eye counts them at once. */
const leaflets = [
  [5, 16.6, -56], [19, 17.3, -48], [33, 17, -55], [47, 15.6, -47], [61, 13.2, -50],
] as const;

/** The drawings for `<use href="#twig-3">`, one for each level. Rendered once on a page that shows twigs. */
export function TwigSprites() {
  return (
    <svg width="0" height="0" className="absolute" aria-hidden="true">
      <defs>
        {[1, 2, 3, 4, 5].map((level) => (
          <g key={level} id={`twig-${level}`}>
            <path d="M1 15.6C18 18.6 42 18 62 13" fill="none" stroke="var(--twig)" strokeWidth="1.8" strokeLinecap="round" />
            {leaflets.map(([x, y, angle], i) =>
              i < level ? (
                <g key={x} transform={`translate(${x} ${y})rotate(${angle})`}>
                  <path d="M0 0C1-5.8 8-7.6 15.5-1 9.5 5 2.5 5.4 0 0Z" fill="var(--leaflet)" />
                  <path d="M0 0Q6-1.7 11.5-1.2" fill="none" stroke="var(--leaflet-rib)" strokeWidth=".9" />
                </g>
              ) : (
                <path key={x} transform={`translate(${x} ${y})rotate(${angle})`} d="M1 0C2-3.6 6.5-4.6 11-.8 7.5 3 3 3.4 1 0Z" fill="none" stroke="var(--bud)" />
              ),
            )}
          </g>
        ))}
      </defs>
    </svg>
  );
}

/** A level from 1 to 5 as leaflets on a twig. The text next to it has to name the level as well. */
export const Twig = ({ level, className }: { level: number; className?: string }) => (
  <svg viewBox="0 0 76 22" aria-hidden="true" className={cn('h-5.5 w-19 shrink-0 overflow-visible', className)}>
    <use href={`#twig-${level}`} />
  </svg>
);
