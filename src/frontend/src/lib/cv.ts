import type { Locale } from '@portfolio/content';

export type CvVariant = 'premium' | 'ats';
export type CvFormat = 'pdf' | 'docx' | 'html';
const names: Record<CvVariant, string> = { premium: 'Premium', ats: 'ATS' };

export const cvHref = (variant: CvVariant, locale: Locale, format: CvFormat) =>
  `/cv/Dawid_Jaloszynski_${names[variant]}_CV_${locale.toUpperCase()}.${format}`;
export const cvTarget = (variant: CvVariant, locale: Locale, format: CvFormat) => `${variant}-${locale}-${format}`;
