import type { Locale } from '@portfolio/content';

// Written out instead of Intl: Node and browsers ship different month abbreviations, which would break hydration.
const months: Record<Locale, string[]> = {
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  pl: ['sty', 'lut', 'mar', 'kwi', 'maj', 'cze', 'lip', 'sie', 'wrz', 'paź', 'lis', 'gru'],
};

export function formatMonth(value: string, locale: Locale) {
  const [year, month] = value.split('-');
  return `${months[locale][Number(month) - 1]} ${year}`;
}

export const formatPeriod = (start: string, end: string | null, locale: Locale, present: string) =>
  `${formatMonth(start, locale)} – ${end ? formatMonth(end, locale) : present}`;

/** Months since year 0; `end` months are inclusive. */
export const monthIndex = (value: string) => {
  const [year, month] = value.split('-').map(Number);
  return year! * 12 + month! - 1;
};

export const formatCount = (value: number) => value.toLocaleString('en-GB');

/** `2026-12-05` as `5 Dec`. */
export const formatDay = (value: string) => `${Number(value.slice(8, 10))} ${months.en[Number(value.slice(5, 7)) - 1]}`;
