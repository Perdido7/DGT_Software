import { ChevronDownIcon, DownloadIcon } from 'lucide-react';

import { useBundle, useHref } from '@/app/bundle';
import { Button } from '@/components/atoms/button';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/atoms/dropdown-menu';
import { analytics } from '@/lib/analytics';
import { cvHref, cvTarget } from '@/lib/cv';

export function CvMenu({ size = 'lg' }: { size?: 'default' | 'lg' }) {
  const { ui, locale } = useBundle();
  const href = useHref();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button size={size} />}>
        <DownloadIcon data-icon="inline-start" />
        {ui.cv.download}
        <ChevronDownIcon data-icon="inline-end" />
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-72">
        {(['premium', 'ats'] as const).map((variant) => (
          <DropdownMenuItem
            key={variant}
            className="py-2"
            render={<a href={cvHref(variant, locale, 'pdf')} download onClick={() => analytics.track('cv_download', cvTarget(variant, locale, 'pdf'))} />}
          >
            <span className="flex-1">
              <span className="block font-medium">{ui.cv[variant]}</span>
              <span className="block text-xs text-muted-foreground">{ui.cv[`${variant}Hint`]}</span>
            </span>
            <span className="text-xs text-muted-foreground">PDF</span>
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem className="py-2" render={<a href={href('/#contact')} />}>
          {ui.cv.other}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
