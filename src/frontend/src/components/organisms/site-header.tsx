import { MenuIcon } from 'lucide-react';
import { useState, type MouseEvent } from 'react';
import { Link, useLocation } from 'react-router';

import { useBundle, useHref, withoutLocale } from '@/app/bundle';
import { useLanguageSwitch } from '@/app/language';
import { preloadPage } from '@/app/routes';
import { loadTextsFor } from '@/app/texts';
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
  const language = useLanguageSwitch();
  const isRecruiter = withoutLocale(pathname) === '/recruiter';
  const links = [
    ['/#skills', ui.nav.skills],
    ['/#roadmap', ui.nav.path],
    ['/#work', ui.nav.work],
    ['/#practice', ui.nav.practice],
    ['/experience', ui.nav.experience],
    ['/lab', ui.nav.lab],
    ['/#contact', ui.nav.contact],
  ] as const;
  const recruiterLink = isRecruiter ? (['/', ui.recruiter.switch] as const) : (['/recruiter', ui.nav.recruiter] as const);

  /** Pages in their own files are fetched as soon as the visitor points at a link to them. */
  const prefetch = (path: string) => () => {
    void Promise.all([preloadPage(path), loadTextsFor(path, locale)]).catch(() => {});
  };
  const languageLink = {
    to: language.href,
    hrefLang: language.other,
    lang: language.other,
    onPointerEnter: language.prefetch,
    onFocus: language.prefetch,
    onClick: (event: MouseEvent) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      setOpen(false);
      void language.change();
    },
  };

  return (
    <header className="sticky top-0 z-40 border-b border-border/70 bg-background/80 backdrop-blur-md">
      <div className="shell flex h-16 items-center gap-2">
        <Link to={href('/')} className="mr-auto flex items-center gap-2.5 font-semibold tracking-tight" aria-label={ui.nav.home}>
          <Logo />
          <span className="whitespace-nowrap max-xs:hidden">{content.profile.identity.fullName}</span>
        </Link>
        <nav aria-label={ui.nav.main} className="hidden items-center lg:flex">
          {links.map(([to, label]) => (
            <Link key={to} to={href(to)} onPointerEnter={prefetch(to)} onFocus={prefetch(to)} className={cn('px-2 py-2 text-sm whitespace-nowrap xl:px-3 text-muted-foreground transition-colors hover:text-foreground', to === '/#skills' && 'max-xl:hidden')}>
              {label}
            </Link>
          ))}
        </nav>
        <Link to={href(recruiterLink[0])} className={cn(buttonVariants({ variant: 'outline' }), 'mx-1 h-9 px-3')}>
          {recruiterLink[1]}
        </Link>
        <Link
          {...languageLink}
          className={cn(buttonVariants({ variant: 'ghost', size: 'lg' }), 'max-sm:hidden')}
          aria-label={ui.nav.languageLabel}
        >
          {language.other.toUpperCase()}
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
              <Link {...languageLink} className="py-3">
                {ui.nav.language}
              </Link>
            </nav>
          </SheetContent>
        </Sheet>
      </div>
    </header>
  );
}
