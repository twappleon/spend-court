import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { SUPPORTED_LANGUAGES, type LangCode, type LangMeta, type TranslationDict } from './types';
import { TRANSLATIONS } from './translations';

export { SUPPORTED_LANGUAGES, type LangCode, type LangMeta, type TranslationDict };

const LANG_STORAGE_KEY = 'spend_court_lang_v1';
const SUPPORTED_SET = new Set<string>(SUPPORTED_LANGUAGES.map((l) => l.code));

export function mapBrowserTagToLang(rawTag: string | undefined | null): LangCode | null {
  if (!rawTag) return null;
  const tag = rawTag.trim().toLowerCase().replaceAll('_', '-');
  if (!tag) return null;

  // Chinese script / region disambiguation
  if (tag === 'zh-tw' || tag === 'zh-hk' || tag === 'zh-mo' || tag.startsWith('zh-hant')) {
    return 'zh-TW';
  }
  if (tag === 'zh-cn' || tag === 'zh-sg' || tag.startsWith('zh-hans') || tag === 'zh') {
    return 'zh-CN';
  }

  // Exact match
  for (const meta of SUPPORTED_LANGUAGES) {
    if (meta.code.toLowerCase() === tag) return meta.code;
  }

  // Primary subtag match (e.g. "fil-PH" -> "tl", "pt-BR" -> "pt", "es-MX" -> "es")
  const primary = tag.split('-')[0];
  if (primary === 'fil' || primary === 'tl') return 'tl';
  if (primary === 'in') return 'id';
  if (primary === 'iw') return 'en'; // unsupported -> fallback handled by caller
  if (SUPPORTED_SET.has(primary)) return primary as LangCode;

  return null;
}

export function detectSystemLanguage(): LangCode {
  if (typeof window !== 'undefined') {
    // 1. Clean language path prefix (/en/, /ja/, /pt/, /zh-cn/, etc.)
    try {
      const seg = window.location.pathname.replace(/^\/+|\/+$/g, '').split('/')[0];
      if (seg) {
        const mappedPath = mapBrowserTagToLang(seg);
        if (mappedPath) return mappedPath;
      }
    } catch {
      // ignore
    }

    // 2. Allow URL query override for testing/sharing (?lang=ja)
    try {
      const qsLang = new URLSearchParams(window.location.search).get('lang');
      const mappedQs = mapBrowserTagToLang(qsLang);
      if (mappedQs) return mappedQs;
    } catch {
      // ignore
    }

    // Saved manual user choice
    try {
      const saved = localStorage.getItem(LANG_STORAGE_KEY);
      if (saved && SUPPORTED_SET.has(saved)) return saved as LangCode;
    } catch {
      // ignore
    }

    // System browser languages (navigator.languages -> navigator.language)
    const candidates: string[] = [];
    if (Array.isArray(navigator.languages)) candidates.push(...navigator.languages);
    if (navigator.language) candidates.push(navigator.language);

    for (const cand of candidates) {
      const matched = mapBrowserTagToLang(cand);
      if (matched) return matched;
    }
  }
  // Strict fallback to English when unrecognized
  return 'en';
}

// Module-level active language so pure utils (judgeEngine, workTimeService, monetization) stay 100% synced
let activeLangState: LangCode = detectSystemLanguage();

export function getActiveLang(): LangCode {
  return activeLangState;
}

export function getLangMeta(lang: LangCode = activeLangState): LangMeta {
  return SUPPORTED_LANGUAGES.find((l) => l.code === lang) ?? SUPPORTED_LANGUAGES[0];
}

export function getDict(lang: LangCode = activeLangState): TranslationDict {
  return TRANSLATIONS[lang] ?? TRANSLATIONS.en;
}

export function interpolate(
  template: string,
  params?: Record<string, string | number>
): string {
  if (!params) return template;
  let out = template;
  for (const [k, v] of Object.entries(params)) {
    out = out.replaceAll(`{${k}}`, String(v));
  }
  return out;
}

export function tGlobal(
  key: keyof TranslationDict,
  params?: Record<string, string | number>,
  lang: LangCode = activeLangState
): string {
  const dict = getDict(lang);
  const val = dict[key];
  if (typeof val !== 'string') return String(key);
  return interpolate(val, params);
}

interface I18nContextValue {
  lang: LangCode;
  meta: LangMeta;
  dict: TranslationDict;
  setLang: (next: LangCode) => void;
  t: (key: keyof TranslationDict, params?: Record<string, string | number>) => string;
}

const I18nContext = createContext<I18nContextValue>({
  lang: 'en',
  meta: SUPPORTED_LANGUAGES[0],
  dict: TRANSLATIONS.en,
  setLang: () => undefined,
  t: (k, p) => tGlobal(k, p, 'en'),
});

export const I18nProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<LangCode>(() => {
    const initial = detectSystemLanguage();
    activeLangState = initial;
    return initial;
  });

  const setLang = (next: LangCode) => {
    activeLangState = next;
    setLangState(next);
    try {
      localStorage.setItem(LANG_STORAGE_KEY, next);
    } catch {
      // ignore
    }
  };

  const meta = useMemo(() => getLangMeta(lang), [lang]);
  const dict = useMemo(() => getDict(lang), [lang]);

  useEffect(() => {
    activeLangState = lang;
    if (typeof document !== 'undefined') {
      document.documentElement.lang = meta.bcp47;
      document.documentElement.dir = meta.dir;
      document.title = dict.docTitle;
    }
  }, [lang, meta, dict]);

  const value = useMemo<I18nContextValue>(
    () => ({
      lang,
      meta,
      dict,
      setLang,
      t: (key, params) => tGlobal(key, params, lang),
    }),
    [lang, meta, dict]
  );

  return React.createElement(I18nContext.Provider, { value }, children);
};

export function useI18n(): I18nContextValue {
  return useContext(I18nContext);
}
