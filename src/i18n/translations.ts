import type { LangCode, TranslationDict } from './types';
import { EN_ZH_CJK_LOCALES } from './locales/en_zh_cjk';
import { EUROPE_WEST_LOCALES } from './locales/europe_west';
import { EUROPE_EAST_LOCALES } from './locales/europe_east';
import { ASIA_MENA_LOCALES } from './locales/asia_mena';

export const TRANSLATIONS: Record<LangCode, TranslationDict> = {
  ...EN_ZH_CJK_LOCALES,
  ...EUROPE_WEST_LOCALES,
  ...EUROPE_EAST_LOCALES,
  ...ASIA_MENA_LOCALES,
};
