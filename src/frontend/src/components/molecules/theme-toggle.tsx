import { MoonIcon, SunIcon } from 'lucide-react';
import { useSyncExternalStore } from 'react';

import { useUi } from '@/app/bundle';
import { Button } from '@/components/atoms/button';

const subscribe = (notify: () => void) => {
  const observer = new MutationObserver(notify);
  observer.observe(document.documentElement, { attributeFilter: ['class'] });
  return () => observer.disconnect();
};
const isDark = () => document.documentElement.classList.contains('dark');

export const useIsDark = () => useSyncExternalStore(subscribe, isDark, () => true);

export function ThemeToggle() {
  const ui = useUi();
  const dark = useIsDark();
  const toggle = () => {
    document.documentElement.classList.toggle('dark', !dark);
    try {
      localStorage.setItem('theme', dark ? 'light' : 'dark');
    } catch {
      // Private mode: the choice lasts until the page is closed.
    }
  };
  return (
    <Button variant="ghost" size="icon-lg" onClick={toggle} aria-label={dark ? ui.nav.themeToLight : ui.nav.themeToDark}>
      {dark ? <SunIcon /> : <MoonIcon />}
    </Button>
  );
}
