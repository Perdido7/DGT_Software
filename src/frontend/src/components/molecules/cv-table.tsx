import { useUi } from '@/app/bundle';
import { analytics } from '@/lib/analytics';
import { cvHref, cvTarget } from '@/lib/cv';

export function CvTable() {
  const ui = useUi();
  const languages = { en: ui.cv.english, pl: ui.cv.polish };
  return (
    <div>
      <h3 className="text-xl">{ui.cv.title}</h3>
      <ul className="mt-4 divide-y border-y">
        {(['premium', 'ats'] as const).flatMap((variant) =>
          (['en', 'pl'] as const).map((locale) => (
            <li key={variant + locale} className="flex items-baseline gap-x-3 py-3 sm:gap-x-5">
              <span className="mr-auto">
                {ui.cv[variant]}, <span className="whitespace-nowrap">{languages[locale]}</span>
              </span>
              {(['pdf', 'docx', 'html'] as const).map((format) => (
                <a
                  key={format}
                  href={cvHref(variant, locale, format)}
                  download={format !== 'html'}
                  className="link px-1 py-1 text-sm uppercase"
                  aria-label={`${ui.cv[variant]}, ${languages[locale]}, ${format.toUpperCase()}`}
                  onClick={() => analytics.track('cv_download', cvTarget(variant, locale, format))}
                >
                  {format}
                </a>
              ))}
            </li>
          )),
        )}
      </ul>
    </div>
  );
}
