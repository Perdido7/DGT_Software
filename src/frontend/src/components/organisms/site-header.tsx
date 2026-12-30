import { MenuIcon } from 'lucide-react';
import { useState } from 'react';
import { Link, useLocation } from 'react-router';

import { localize, useBundle, useHref, withoutLocale } from '@/app/bundle';
import { Button, buttonVariants } from '@/components/atoms/button';
import { Logo } from '@/components/atoms/logo';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/atoms/sheet';
import { ThemeToggle } from '@/components/molecules/theme-toggle';
import { cn } from '@/lib/utils';

export function SiteHeader() {
  const { ui, locale, content } = useBundle();
  const href = useHref();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const other = locale === 'en' ? 'pl' : 'en';
  const isRecruiter = withoutLocale(pathname) === '/recruiter';
  const links = [
    ['/#experience', ui.nav.experience],
    ['/#work', ui.nav.work],
    ['/#playground', ui.nav.playground],
    ['/#technology', ui.nav.technology],
    ['/#contact', ui.nav.contact],
  ] as const;
  const recruiterLink = isRecruiter ? (['/', ui.recruiter.switch] as const) : (['/recruiter', ui.nav.recruiter] as const);

  return (
    <header className="sticky top-0 z-40 border-b border-border/70 bg-background/80 backdrop-blur-md">
      <div className="shell flex h-16 items-center gap-2">
        <Link to={href('/')} className="mr-auto flex items-center gap-2.5 font-semibold tracking-tight" aria-label={ui.nav.home}>
          <Logo />
          <span className="max-xs:hidden">{content.profile.identity.fullName}</span>
        </Link>
        <nav aria-label={ui.nav.main} className="hidden items-center lg:flex">
          {links.map(([to, label]) => (
            <Link key={to} to={href(to)} className="px-3 py-2 text-sm text-muted-foreground transition-colors hover:text-foreground">
              {label}
            </Link>
          ))}
        </nav>
        <Link to={href(recruiterLink[0])} className={cn(buttonVariants({ variant: 'outline' }), 'mx-1 h-9 px-3')}>
          {recruiterLink[1]}
        </Link>
        <Link
          to={localize(other, withoutLocale(pathname))}
          hrefLang={other}
          lang={other}
          className={cn(buttonVariants({ variant: 'ghost', size: 'lg' }), 'max-sm:hidden')}
          aria-label={ui.nav.languageLabel}
        >
          {other.toUpperCase()}
        </Link>
        <ThemeToggle />
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger render={<Button variant="ghost" size="icon-lg" className="lg:hidden" aria-label={ui.nav.menu} />}>
            <MenuIcon />
          </SheetTrigger>
          <SheetContent>
            <SheetHeader>
              <SheetTitle>{ui.nav.menu}</SheetTitle>
            </SheetHeader>
            <nav aria-label={ui.nav.main} className="flex flex-col px-4 text-lg">
              {[...links, recruiterLink].map(([to, label]) => (
                <Link key={to} to={href(to)} onClick={() => setOpen(false)} className="border-b py-3">
                  {label}
                </Link>
              ))}
              <Link to={localize(other, withoutLocale(pathname))} onClick={() => setOpen(false)} hrefLang={other} lang={other} className="py-3">
                {ui.nav.language}
              </Link>
            </nav>
          </SheetContent>
        </Sheet>
      </div>
    </header>
  );
}
