// Runs before first paint so the chosen theme never flashes. External file: the CSP allows no inline scripts.
try {
  if (localStorage.getItem('theme') === 'light') document.documentElement.classList.remove('dark');
} catch {}
