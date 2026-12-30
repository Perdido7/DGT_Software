import type { ReactNode } from 'react';

import { Button } from '@/components/atoms/button';
import { Logo } from '@/components/atoms/logo';
import { ThemeToggle } from '@/components/molecules/theme-toggle';
import type { AdminProfile } from '@/lib/admin';

export function AdminLayout({ profile, children }: { profile: AdminProfile | null; children: ReactNode }) {
  return (
    <div className="flex min-h-svh flex-col">
      <header className="border-b">
        <div className="shell flex h-16 items-center gap-4">
          <a href="/" className="flex items-center gap-2.5 font-semibold" aria-label="Public site">
            <Logo />
            <span className="max-sm:sr-only">Public site</span>
          </a>
          <div className="ml-auto flex items-center gap-3 text-sm">
            {profile && (
              <>
                <span className="truncate text-muted-foreground max-sm:hidden">
                  {profile.name}
                  {profile.authMode === 'development' && ' (development sign-in)'}
                </span>
                <form method="post" action="/admin/signout">
                  <Button type="submit" variant="outline" size="lg">
                    Sign out
                  </Button>
                </form>
              </>
            )}
            <ThemeToggle />
          </div>
        </div>
      </header>
      <main className="shell flex-1 py-10 sm:py-14">{children}</main>
    </div>
  );
}
