// Centralized organic monetization & conversion hub for Spend Court
// Supports all 22 languages + runtime Cloud Run env overrides (window.__SPEND_COURT_MONETIZE__)

import { trackEvent } from '../services/analyticsService';
import { getActiveLang, getDict, type LangCode } from '../i18n';

export type MerchantId = 'shopee' | 'momo' | 'pchome' | 'biggo' | 'google' | 'amazon';

export interface RuntimeMonetizationOverrides {
  defaultAffiliatePrefix?: string;
  shopeePrefix?: string;
  momoPrefix?: string;
  pchomePrefix?: string;
  biggoPrefix?: string;
  amazonPrefix?: string;
  tipJarUrl?: string;
  tipJarLabel?: string;
  investGuideUrl?: string;
  investGuideLabel?: string;
  lineStickerStoreUrl?: string;
  /** Published Chrome Web Store listing URL (switches UI automatically to 1-click Store install!) */
  chromeWebStoreUrl?: string;
}

declare global {
  interface Window {
    __SPEND_COURT_MONETIZE__?: RuntimeMonetizationOverrides;
  }
}

const DEFAULT_OVERRIDES: RuntimeMonetizationOverrides = {
  defaultAffiliatePrefix: '',
  shopeePrefix: '',
  momoPrefix: '',
  pchomePrefix: '',
  biggoPrefix: '',
  amazonPrefix: '',
  tipJarUrl: '',
  tipJarLabel: '',
  investGuideUrl: '',
  investGuideLabel: '',
  lineStickerStoreUrl: 'https://store.line.me/stickershop/product/37923366/zh-Hant',
  chromeWebStoreUrl: '',
};

function getRuntimeOverrides(): RuntimeMonetizationOverrides {
  if (typeof window !== 'undefined' && window.__SPEND_COURT_MONETIZE__) {
    return { ...DEFAULT_OVERRIDES, ...window.__SPEND_COURT_MONETIZE__ };
  }
  return DEFAULT_OVERRIDES;
}

function appendUtm(
  rawUrl: string,
  placement: string,
  medium: string,
  campaign?: string
): string {
  try {
    const u = new URL(rawUrl);
    if (!u.searchParams.has('utm_source')) u.searchParams.set('utm_source', 'spend_court');
    if (!u.searchParams.has('utm_medium')) u.searchParams.set('utm_medium', medium);
    if (campaign && !u.searchParams.has('utm_campaign')) {
      u.searchParams.set('utm_campaign', campaign);
    }
    if (placement && !u.searchParams.has('utm_content')) {
      u.searchParams.set('utm_content', placement);
    }
    return u.toString();
  } catch {
    return rawUrl;
  }
}

export function getChromeWebStoreUrl(): string {
  return (getRuntimeOverrides().chromeWebStoreUrl || '').trim();
}

export const CREATOR_STICKER = {
  id: 'bobo_offwork',
  name: '波波下班逃走中',
  tagline: '16 LINE stickers',
  previewBaseUrl: 'https://twappleon.github.io/line-sticker-catalog/bobo-offwork/',
} as const;

export function getLineStickerStoreUrl(placement: string): string {
  const base =
    getRuntimeOverrides().lineStickerStoreUrl ||
    'https://store.line.me/stickershop/product/37923366/zh-Hant';
  return appendUtm(base, placement, 'organic_creator', CREATOR_STICKER.id);
}

export function getLineStickerPreviewUrl(placement: string): string {
  return appendUtm(
    CREATOR_STICKER.previewBaseUrl,
    placement,
    'organic_creator',
    CREATOR_STICKER.id
  );
}

export const LINE_STICKER_STORE_URL = getLineStickerStoreUrl('default');
export const LINE_STICKER_PREVIEW_URL = getLineStickerPreviewUrl('default');

export function getSisterSiteUrl(placement: string, query?: string): string {
  const base = 'https://regretradar.org/';
  const url = appendUtm(base, placement, 'sister_ecosystem', 'regretradar');
  if (!query) return url;
  try {
    const u = new URL(url);
    u.searchParams.set('q', query.slice(0, 40));
    return u.toString();
  } catch {
    return url;
  }
}

export const SISTER_SITE_REGRETRADAR_URL = getSisterSiteUrl('footer');

export interface PriceCompareLink {
  id: MerchantId;
  label: string;
  url: string;
  isAffiliate: boolean;
}

function resolveMerchantPrefix(merchant: MerchantId): string {
  const cfg = getRuntimeOverrides();
  const specific =
    merchant === 'shopee'
      ? cfg.shopeePrefix
      : merchant === 'momo'
      ? cfg.momoPrefix
      : merchant === 'pchome'
      ? cfg.pchomePrefix
      : merchant === 'biggo'
      ? cfg.biggoPrefix
      : merchant === 'amazon'
      ? cfg.amazonPrefix
      : '';
  return (specific || cfg.defaultAffiliatePrefix || '').trim();
}

function wrapMerchantUrl(
  merchant: MerchantId,
  targetUrl: string
): { url: string; isAffiliate: boolean } {
  const prefix = resolveMerchantPrefix(merchant);
  if (!prefix) {
    return { url: targetUrl, isAffiliate: false };
  }
  return {
    url: `${prefix}${encodeURIComponent(targetUrl)}`,
    isAffiliate: true,
  };
}

export function hasActiveAffiliatePrefix(): boolean {
  const cfg = getRuntimeOverrides();
  return Boolean(
    (cfg.defaultAffiliatePrefix || '').trim() ||
      (cfg.shopeePrefix || '').trim() ||
      (cfg.momoPrefix || '').trim() ||
      (cfg.pchomePrefix || '').trim() ||
      (cfg.biggoPrefix || '').trim() ||
      (cfg.amazonPrefix || '').trim()
  );
}

export function cleanProductSearchQuery(itemTitle: string): string {
  return itemTitle
    .replace(/[（(][^）)]*[）)]/g, ' ')
    .replace(/【[^】]*】/g, ' ')
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 40);
}

export function buildPriceCompareLinks(
  itemTitle: string,
  lang: LangCode = getActiveLang()
): PriceCompareLink[] {
  const cleanQuery = cleanProductSearchQuery(itemTitle) || itemTitle.trim().slice(0, 40);
  const q = encodeURIComponent(cleanQuery);
  const labels = getDict(lang).merchants;

  const twMerchants: Array<{ id: MerchantId; label: string; rawUrl: string }> = [
    { id: 'shopee', label: labels.shopee, rawUrl: `https://shopee.tw/search?keyword=${q}` },
    { id: 'momo', label: labels.momo, rawUrl: `https://www.momoshop.com.tw/search/searchShop.jsp?keyword=${q}` },
    { id: 'pchome', label: labels.pchome, rawUrl: `https://24h.pchome.com.tw/search/?q=${q}` },
    { id: 'biggo', label: labels.biggo, rawUrl: `https://biggo.com.tw/s/${q}/` },
    { id: 'google', label: labels.google, rawUrl: `https://www.google.com/search?tbm=shop&q=${q}` },
  ];

  const globalMerchants: Array<{ id: MerchantId; label: string; rawUrl: string }> = [
    { id: 'amazon', label: labels.amazon, rawUrl: `https://www.amazon.com/s?k=${q}` },
    { id: 'google', label: labels.google, rawUrl: `https://www.google.com/search?tbm=shop&q=${q}` },
    { id: 'shopee', label: labels.shopee, rawUrl: `https://shopee.com/search?keyword=${q}` },
  ];

  const candidates = lang === 'zh-TW' ? twMerchants : globalMerchants;

  return candidates.map((item) => {
    const wrapped = wrapMerchantUrl(item.id, item.rawUrl);
    return {
      id: item.id,
      label: item.label,
      url: wrapped.url,
      isAffiliate: wrapped.isAffiliate,
    };
  });
}

export interface CompoundProjection {
  years: number;
  annualRate: number;
  principalTwd: number;
  futureValueTwd: number;
  profitTwd: number;
}

export function computeCompoundProjection(
  amountTwd: number,
  years: number,
  annualRate: number
): CompoundProjection {
  const principal = Math.max(0, Math.round(amountTwd));
  if (principal <= 0) {
    return { years, annualRate, principalTwd: 0, futureValueTwd: 0, profitTwd: 0 };
  }
  const futureValueTwd = Math.round(principal * Math.pow(1 + annualRate, years));
  return {
    years,
    annualRate,
    principalTwd: principal,
    futureValueTwd,
    profitTwd: Math.max(0, futureValueTwd - principal),
  };
}

export function computeTenYearCompound(amountTwd: number, annualRate = 0.07): number {
  return computeCompoundProjection(amountTwd, 10, annualRate).futureValueTwd;
}

export function getOptionalTipJar(placement: string): { url: string; label: string } | null {
  const cfg = getRuntimeOverrides();
  const raw = (cfg.tipJarUrl || '').trim();
  if (!raw) return null;
  return {
    url: appendUtm(raw, placement, 'organic_tip', 'tip_jar'),
    label: (cfg.tipJarLabel || 'Support').trim(),
  };
}

export function getOptionalInvestGuide(placement: string): { url: string; label: string } | null {
  const cfg = getRuntimeOverrides();
  const raw = (cfg.investGuideUrl || '').trim();
  if (!raw) return null;
  return {
    url: appendUtm(raw, placement, 'saved_money_hub', 'invest_guide'),
    label: (cfg.investGuideLabel || 'ETF Guide').trim(),
  };
}

export function trackMonetizeClick(
  placement: string,
  target: string,
  extra?: Record<string, string | number | boolean | undefined>
): void {
  trackEvent('click_monetize', {
    placement,
    target,
    ...extra,
  });
}

export function trackPriceCompareClick(
  merchant: MerchantId,
  caseId: string,
  priceTwd: number,
  isAffiliate: boolean
): void {
  trackEvent('click_price_compare', {
    merchant,
    case_id: caseId,
    price_twd: Math.round(priceTwd),
    is_affiliate: isAffiliate,
  });
}
