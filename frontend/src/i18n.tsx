import { createContext, useContext, useLayoutEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import ar from './locales/ar.json';

export type Language = 'ar' | 'en';
type Translate = { (value: string): string; (value: ReactNode): ReactNode };
type Locale = { language: Language; setLanguage: (language: Language) => void; t: Translate };
const LocaleContext = createContext<Locale | null>(null);
const dictionary: Record<string, string> = ar;

/** Translate interface copy. Identifiers and original source/user content stay intact. */
function translate(language: Language, value: ReactNode): ReactNode {
  if (Array.isArray(value)) return value.map(item => translate(language, item));
  if (language === 'en' || typeof value !== 'string') return value;
  const key = value.trim();
  let result = dictionary[key];
  if (!result) {
    const days = key.match(/^(\d+) sample days? ago$/);
    const add = key.match(/^(MQ-\d+) added to the maintenance plan\.$/);
    const review = key.match(/^(MQ-\d+) marked as reviewed\.$/);
    const remove = key.match(/^Remove (MQ-\d+)$/);
    const plan = key.match(/^Add (MQ-\d+) to plan$/);
    if (days) { const count = Number(days[1]); result = count === 1 ? "قبل يوم تمثيلي واحد" : count === 2 ? "قبل يومين تمثيليين" : `قبل ${count} ${count <= 10 ? "أيام تمثيلية" : "يومًا تمثيليًا"}`; }
    else if (add) result = `أُضيفت ${add[1]} إلى خطة الصيانة.`;
    else if (review) result = `تمت مراجعة ${review[1]}.`;
    else if (remove) result = `إزالة ${remove[1]}`;
    else if (plan) result = `إضافة ${plan[1]} إلى الخطة`;
    else if (key.includes(', ')) result = key.split(', ').map(part => translate(language, part)).join('، ');
  }
  if (!result) return value;
  return (value.match(/^\s*/)?.[0] || '') + result + (value.match(/\s*$/)?.[0] || '');
}

export function LocaleProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<Language>(() => {
    try { return localStorage.getItem('mirqab.language') === 'en' ? 'en' : 'ar'; }
    catch { return 'ar'; }
  });
  useLayoutEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
    document.title = language === 'ar' ? 'مرقاب | رؤية أوضح للطريق' : 'Mirqab | A clearer view of the street';
    try { localStorage.setItem('mirqab.language', language); } catch { /* Storage may be disabled. */ }
  }, [language]);
  const value = useMemo<Locale>(() => ({ language, setLanguage, t: ((text: ReactNode) => translate(language, text)) as Translate }), [language]);
  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

export function useLocale() {
  const locale = useContext(LocaleContext);
  if (!locale) throw new Error('LocaleProvider is required');
  return locale;
}

export function LanguageToggle() {
  const { language, setLanguage, t } = useLocale();
  return <button type="button" className="language-toggle" onClick={() => setLanguage(language === 'ar' ? 'en' : 'ar')} aria-label={t('Change language')} title={t('Change language')}>
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/></svg>
    <span>{language === 'ar' ? 'العربية' : 'English'}</span><span aria-hidden="true" className="text-[10px]">↔</span>
  </button>;
}

export function Brand() {
  const { language } = useLocale();
  return <span className="inline-flex min-w-0 items-center gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-panel text-distance">
    <svg aria-hidden="true" width="31" height="31" viewBox="0 0 40 40" fill="none" stroke="currentColor"><circle cx="20" cy="20" r="13"/><circle cx="20" cy="20" r="9"/><path d="M20 2v13m0 10v13M2 20h13m10 0h13M8 8l5 5m14 14 5 5m0-24-5 5M13 27l-5 5"/><circle cx="20" cy="20" r="3" fill="var(--color-priority)" stroke="none"/></svg>
  </span><b className="brand-word text-[22px] leading-none">{language === 'ar' ? 'مرقاب' : 'MIRQAB'}</b></span>;
}
