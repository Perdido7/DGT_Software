import { useCallback, useEffect, useState } from 'react';

import { Button, buttonVariants } from '@/components/atoms/button';
import { AnalyticsDashboard } from '@/components/organisms/analytics-dashboard';
import { AdminLayout } from '@/components/templates/admin-layout';
import { fetchProfile, type AdminProfile } from '@/lib/admin';

type Access = { state: 'checking' } | { state: 'granted'; profile: AdminProfile } | { state: 'signed-out' } | { state: 'denied' } | { state: 'offline' };

const fromStatus = (status?: number): Access => ({ state: status === 401 ? 'signed-out' : status === 403 ? 'denied' : 'offline' });

/** The server protects this page and every number on it. The states below only explain what the server decided. */
export default function AdminPage() {
  const [access, setAccess] = useState<Access>({ state: 'checking' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    document.title = 'Analytics';
    document.documentElement.lang = 'en';
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    fetchProfile(controller.signal)
      .then((profile) => setAccess({ state: 'granted', profile }))
      .catch((e: { status?: number }) => !controller.signal.aborted && setAccess(fromStatus(e.status)));
    return () => controller.abort();
  }, [attempt]);
  const onUnauthorized = useCallback((status: number) => setAccess(fromStatus(status)), []);

  return (
    <AdminLayout profile={access.state === 'granted' ? access.profile : null}>
      {access.state === 'checking' && <p role="status">Checking your access</p>}
      {access.state === 'granted' && <AnalyticsDashboard onUnauthorized={onUnauthorized} />}
      {access.state === 'signed-out' && (
        <Notice title="Sign in to see analytics" text="Only the owner of this site has access.">
          <a className={buttonVariants({ size: 'lg' })} href="/admin/signin?returnUrl=/admin/analytics">
            Sign in
          </a>
        </Notice>
      )}
      {access.state === 'denied' && (
        <Notice title="This account has no access" text="You are signed in, but the account does not have the administrator role.">
          <form method="post" action="/admin/signout">
            <Button type="submit" size="lg">
              Sign out
            </Button>
          </form>
        </Notice>
      )}
      {access.state === 'offline' && (
        <Notice title="The server did not answer" text="The public site keeps working without it. Try again in a moment.">
          <Button size="lg" onClick={() => setAttempt((n) => n + 1)}>
            Try again
          </Button>
        </Notice>
      )}
    </AdminLayout>
  );
}

function Notice({ title, text, children }: { title: string; text: string; children: React.ReactNode }) {
  return (
    <div className="max-w-md py-12">
      <h1 className="text-section">{title}</h1>
      <p className="mt-3 mb-7 text-muted-foreground">{text}</p>
      {children}
    </div>
  );
}
