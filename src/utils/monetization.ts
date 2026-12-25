// Centralized organic monetization & conversion hub for Spend Court (消費法庭)
// Principles:
// 1. Zero ads, zero popups, zero hard-sell.
// 2. Never recommend buying on REJECTED cases — only offer price comparison when jury APPROVES.
// 3. Every URL, UTM tag, affiliate prefix, and GA4 event is managed in this single file
//    and can be overridden at runtime via Cloud Run env vars (window.__SPEND_COURT_MONETIZE__)
//    without rebuilding or redeploying code.

import { trackEvent } from '../services/analyticsService';

export type MerchantId = 'shopee' | 'momo' | 'pchome' | 'biggo' | 'google';

export interface RuntimeMonetizationOverrides {
  /** Generic affiliate redirect prefix applied if a merchant-specific prefix is empty */
  defaultAffiliatePrefix?: string;
  /** Per-merchant affiliate deep-link prefixes (e.g. Shopee Affiliate / 通路王 / 聯盟網 / ShopBack) */
  shopeePrefix?: string;
  momoPrefix?: string;
  pchomePrefix?: string;
  biggoPrefix?: string;
  /** Optional creator tip-jar URL (e.g. Portaly / Buy Me a Coffee / 綠界贊助) */
  tipJarUrl?: string;
  tipJarLabel?: string;
  /** Optional beginner savings / ETF guide or brokerage referral URL */
  investGuideUrl?: string;
  investGuideLabel?: string;
  /** Optional override for creator LINE sticker URL */
  lineStickerStoreUrl?: string;
}

declare global {
  interface Window {
    __SPEND_COURT_MONETIZE__?: RuntimeMonetizationOverrides;
  }
}

const DEFAULT_OVERRIDES: RuntimeMonetizationOverrides = {
  // Leave prefixes empty for clean direct comparison links.
  // To activate affiliate tracking without code changes, set Cloud Run env vars:
  // AFFILIATE_DEFAULT_PREFIX / AFFILIATE_SHOPEE_PREFIX / AFFILIATE_MOMO_PREFIX /
  // AFFILIATE_PCHOME_PREFIX / AFFILIATE_BIGGO_PREFIX / MONETIZE_TIP_URL / MONETIZE_INVEST_URL
  defaultAffiliatePrefix: '',
  shopeePrefix: '',
  momoPrefix: '',
  pchomePrefix: '',
  biggoPrefix: '',
  tipJarUrl: '',
  tipJarLabel: '請作者喝杯珍奶',
  investGuideUrl: '',
  investGuideLabel: '新手存股／高利活存整理',
  lineStickerStoreUrl: 'https://store.line.me/stickershop/product/37923366/zh-Hant',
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

// ---------------------------------------------------------------------------
// Mechanism 1: Original Creator IP ("波波下班逃走中" LINE Stickers)
// Earned-moment organic discovery — zero clutter, high warmth & conversion
// ---------------------------------------------------------------------------

export const CREATOR_STICKER = {
  id: 'bobo_offwork',
  name: '波波下班逃走中',
  tagline: '準時下班、通勤、躺平 16 款原創 LINE 貼圖',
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

// Backwards-compatible exports
export const LINE_STICKER_STORE_URL = getLineStickerStoreUrl('default');
export const LINE_STICKER_PREVIEW_URL = getLineStickerPreviewUrl('default');

// Sister free community site (RegretRadar 避雷島)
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

// ---------------------------------------------------------------------------
// Mechanism 2: Verdict-Gated Smart Price Compare (Approved Cases ONLY!)
// Shows comparison links ONLY when the jury approves buying, never on rejects.
// Supports per-merchant affiliate redirect prefixes via Cloud Run env vars.
// ---------------------------------------------------------------------------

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
      : '';
  return (specific || cfg.defaultAffiliatePrefix || '').trim();
}

function wrapMerchantUrl(merchant: MerchantId, targetUrl: string): {
  url: string;
  isAffiliate: boolean;
} {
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
      (cfg.biggoPrefix || '').trim()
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

export function buildPriceCompareLinks(itemTitle: string): PriceCompareLink[] {
  const cleanQuery = cleanProductSearchQuery(itemTitle) || itemTitle.trim().slice(0, 40);
  const q = encodeURIComponent(cleanQuery);

  const candidates: Array<{ id: MerchantId; label: string; rawUrl: string }> = [
    {
      id: 'shopee',
      label: '蝦皮查低價',
      rawUrl: `https://shopee.tw/search?keyword=${q}`,
    },
    {
      id: 'momo',
      label: 'momo 比價',
      rawUrl: `https://www.momoshop.com.tw/search/searchShop.jsp?keyword=${q}`,
    },
    {
      id: 'pchome',
      label: 'PChome 24h',
      rawUrl: `https://24h.pchome.com.tw/search/?q=${q}`,
    },
    {
      id: 'biggo',
      label: 'BigGo 歷史低價',
      rawUrl: `https://biggo.com.tw/s/${q}/`,
    },
    {
      id: 'google',
      label: 'Google 購物',
      rawUrl: `https://www.google.com/search?tbm=shop&q=${q}`,
    },
  ];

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

// ---------------------------------------------------------------------------
// Mechanism 3: Saved-Money Compound Projection & Optional Tip / Finance Hub
// Turns resisted impulse money into positive wealth momentum (5/10/20 yrs)
// with zero-pressure optional tip-jar & educational/referral slots.
// ---------------------------------------------------------------------------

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
    label: (cfg.tipJarLabel || '請作者喝杯珍奶').trim(),
  };
}

export function getOptionalInvestGuide(placement: string): { url: string; label: string } | null {
  const cfg = getRuntimeOverrides();
  const raw = (cfg.investGuideUrl || '').trim();
  if (!raw) return null;
  return {
    url: appendUtm(raw, placement, 'saved_money_hub', 'invest_guide'),
    label: (cfg.investGuideLabel || '新手存股／高利活存整理').trim(),
  };
}

// ---------------------------------------------------------------------------
// Unified GA4 / Firebase Analytics Conversion Tracking Helpers
// ---------------------------------------------------------------------------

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
