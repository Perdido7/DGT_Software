import { MoonIcon, SunIcon } from 'lucide-react';

import { useUi } from '@/app/bundle';
import { Button } from '@/components/atoms/button';
import { useIsDark } from '@/hooks/use-theme';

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
