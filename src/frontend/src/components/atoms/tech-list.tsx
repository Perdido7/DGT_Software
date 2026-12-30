import { useBundle } from '@/app/bundle';
import { cn } from '@/lib/utils';

/** Technology names as running text. They are facts to read, not badges to decorate the page. */
export function TechList({ ids, className }: { ids: string[]; className?: string }) {
  const { technologies } = useBundle().content;
  const labels = ids.map((id) => technologies.items.find((t) => t.id === id)?.label ?? id);
  return (
    <ul className={cn('flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground', className)}>
      {labels.map((label) => (
        <li key={label}>{label}</li>
      ))}
    </ul>
  );
}
