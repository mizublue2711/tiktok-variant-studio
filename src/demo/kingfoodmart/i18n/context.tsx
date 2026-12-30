import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { DemoDictionary, DemoLocale } from './types';
import { VI_DICTIONARY } from './vi';
import { EN_DICTIONARY } from './en';

const STORAGE_KEY = 'kfm_demo_locale';

const DICTIONARIES: Record<DemoLocale, DemoDictionary> = {
  vi: VI_DICTIONARY,
  en: EN_DICTIONARY,
};

function detectInitialLocale(): DemoLocale {
  if (typeof window === 'undefined') return 'vi';
  try {
    const params = new URLSearchParams(window.location.search);
    const q = params.get('lang')?.toLowerCase();
    if (q === 'en' || q === 'vi') return q;
  } catch {}
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === 'en' || saved === 'vi') return saved;
  } catch {}
  return 'vi';
}

interface LocaleContextValue {
  locale: DemoLocale;
  setLocale: (next: DemoLocale) => void;
  t: DemoDictionary;
}

const LocaleContext = createContext<LocaleContextValue>({
  locale: 'vi',
  setLocale: () => {},
  t: VI_DICTIONARY,
});

export const LocaleProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [locale, setLocaleState] = useState<DemoLocale>(detectInitialLocale);

  const setLocale = useCallback((next: DemoLocale) => {
    setLocaleState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {}
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('lang', next);
      window.history.replaceState({}, '', url.toString());
    } catch {}
  }, []);

  const t = DICTIONARIES[locale];

  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.lang = locale;
    document.title = t.meta.title;
    const descMeta = document.querySelector('meta[name="description"]');
    if (descMeta) descMeta.setAttribute('content', t.meta.description);
    const ogTitle = document.querySelector('meta[property="og:title"]');
    if (ogTitle) ogTitle.setAttribute('content', t.meta.title);
    const ogDesc = document.querySelector('meta[property="og:description"]');
    if (ogDesc) ogDesc.setAttribute('content', t.meta.description);
  }, [locale, t.meta.title, t.meta.description]);

  return (
    <LocaleContext.Provider value={{ locale, setLocale, t }}>
      {children}
    </LocaleContext.Provider>
  );
};

export function useDemoLocale(): LocaleContextValue {
  return useContext(LocaleContext);
}
