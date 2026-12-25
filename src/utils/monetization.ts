// Centralized organic monetization & conversion URLs (zero hard-sell, transparent, UTM + GA4 ready)

export const LINE_STICKER_STORE_URL =
  'https://store.line.me/stickershop/product/37923366/zh-Hant?utm_source=spend_court&utm_medium=organic_tip&utm_campaign=bobo_offwork';

export const LINE_STICKER_PREVIEW_URL =
  'https://twappleon.github.io/line-sticker-catalog/bobo-offwork/?utm_source=spend_court&utm_medium=organic_tip&utm_campaign=bobo_offwork';

export const SISTER_SITE_REGRETRADAR_URL =
  'https://regretradar.org/?utm_source=spend_court&utm_medium=sister_ecosystem';

// Optional affiliate wrapper prefixes (leave empty for clean direct comparison links;
// fill with your Shopee / BigGo / ShopBack / LINE Shopping affiliate redirect prefix anytime)
const AFFILIATE_WRAPPER_PREFIX = '';

function wrapAffiliate(targetUrl: string): string {
  if (!AFFILIATE_WRAPPER_PREFIX) return targetUrl;
  return `${AFFILIATE_WRAPPER_PREFIX}${encodeURIComponent(targetUrl)}`;
}

export interface PriceCompareLink {
  id: 'shopee' | 'momo' | 'google';
  label: string;
  url: string;
}

export function buildPriceCompareLinks(itemTitle: string): PriceCompareLink[] {
  const cleanQuery = itemTitle
    .replace(/[（(][^）)]*[）)]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 40);
  const q = encodeURIComponent(cleanQuery || itemTitle);

  return [
    {
      id: 'shopee',
      label: '蝦皮查低價',
      url: wrapAffiliate(`https://shopee.tw/search?keyword=${q}`),
    },
    {
      id: 'momo',
      label: 'momo 比價',
      url: wrapAffiliate(`https://www.momoshop.com.tw/search/searchShop.jsp?keyword=${q}`),
    },
    {
      id: 'google',
      label: 'Google 比價',
      url: wrapAffiliate(`https://www.google.com/search?tbm=shop&q=${q}`),
    },
  ];
}

export function computeTenYearCompound(amountTwd: number, annualRate = 0.07): number {
  if (amountTwd <= 0) return 0;
  return Math.round(amountTwd * Math.pow(1 + annualRate, 10));
}
