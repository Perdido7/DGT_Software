export function Logo() {
  return (
    <svg viewBox="0 0 24 26" className="h-6 w-auto shrink-0" aria-hidden="true">
      <path d="M12 1l10.4 6L12 13 1.6 7z" fill="var(--request)" />
      <path d="M1.6 9.4l10.4 6V24L1.6 18z" fill="var(--foreground)" opacity=".5" />
      <path d="M22.4 9.4L12 15.4V24l10.4-6z" fill="var(--foreground)" opacity=".28" />
    </svg>
  );
}
