import type { AiTone, ApprovalRequest, CurrencyCode, RequestCategory, VoteDecision } from '../types';
import { getActiveLang, getDict, getLangMeta, interpolate, tGlobal, type LangCode } from '../i18n';

export interface CurrencyMeta {
  code: CurrencyCode;
  symbol: string;
  label: string;
  rateToTwd: number;
}

export const CURRENCIES: Record<CurrencyCode, CurrencyMeta> = {
  TWD: { code: 'TWD', symbol: 'NT$', label: 'TWD NT$', rateToTwd: 1 },
  HKD: { code: 'HKD', symbol: 'HK$', label: 'HKD HK$', rateToTwd: 4.15 },
  CNY: { code: 'CNY', symbol: '¥', label: 'CNY ¥', rateToTwd: 4.45 },
  USD: { code: 'USD', symbol: 'US$', label: 'USD $', rateToTwd: 32.5 },
  JPY: { code: 'JPY', symbol: 'JP¥', label: 'JPY ¥', rateToTwd: 0.215 },
};

export const CURRENCY_LIST: CurrencyMeta[] = Object.values(CURRENCIES);

export function getCurrencyList(lang: LangCode = getActiveLang()): CurrencyMeta[] {
  const dict = getDict(lang);
  return CURRENCY_LIST.map((c) => ({
    ...c,
    label: dict.currencyLabels[c.code] || c.label,
  }));
}

export interface CategoryMeta {
  id: RequestCategory;
  label: string;
  emoji: string;
}

const CATEGORY_EMOJI: Record<RequestCategory, string> = {
  tiny_absurd: '🍜',
  big_impulse: '🔥',
  tech: '🎮',
  food: '🧋',
  fashion: '👟',
  lifestyle: '🛋️',
};

export const CATEGORY_IDS: RequestCategory[] = [
  'tiny_absurd',
  'big_impulse',
  'tech',
  'food',
  'fashion',
  'lifestyle',
];

export function getCategoryMeta(id: RequestCategory, lang: LangCode = getActiveLang()): CategoryMeta {
  const dict = getDict(lang);
  return {
    id,
    label: dict.categories[id] || id,
    emoji: CATEGORY_EMOJI[id] || '⚖️',
  };
}

export function getCategoryList(lang: LangCode = getActiveLang()): CategoryMeta[] {
  return CATEGORY_IDS.map((id) => getCategoryMeta(id, lang));
}

// Backwards-compatible exports (prefer getCategoryMeta / getCategoryList / getPresetRemarks in components)
export const CATEGORIES: Record<RequestCategory, CategoryMeta> = {
  tiny_absurd: { id: 'tiny_absurd', label: 'Tiny Absurd', emoji: '🍜' },
  big_impulse: { id: 'big_impulse', label: 'Big Impulse', emoji: '🔥' },
  tech: { id: 'tech', label: 'Tech', emoji: '🎮' },
  food: { id: 'food', label: 'Food & Fun', emoji: '🧋' },
  fashion: { id: 'fashion', label: 'Fashion', emoji: '👟' },
  lifestyle: { id: 'lifestyle', label: 'Lifestyle', emoji: '🛋️' },
};

export const CATEGORY_LIST: CategoryMeta[] = Object.values(CATEGORIES);

export function getPresetRemarks(lang: LangCode = getActiveLang()): Record<VoteDecision, string[]> {
  return getDict(lang).presetRemarks;
}

export const PRESET_REMARKS: Record<VoteDecision, string[]> = getPresetRemarks('en');

export function toTwd(price: number, currency: CurrencyCode): number {
  const rate = CURRENCIES[currency]?.rateToTwd ?? 1;
  return Math.round(price * rate * 100) / 100;
}

export function fromTwd(priceTwd: number, targetCurrency: CurrencyCode): number {
  const rate = CURRENCIES[targetCurrency]?.rateToTwd ?? 1;
  const val = priceTwd / rate;
  if (targetCurrency === 'USD') return Math.round(val * 100) / 100;
  if (val >= 100) return Math.round(val);
  return Math.round(val * 10) / 10;
}

export function formatMoney(
  price: number,
  currency: CurrencyCode,
  lang: LangCode = getActiveLang()
): string {
  const meta = CURRENCIES[currency] ?? CURRENCIES.TWD;
  const locale = getLangMeta(lang).bcp47;
  const formatted = Number.isInteger(price)
    ? price.toLocaleString(locale)
    : price.toLocaleString(locale, { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  return `${meta.symbol}${formatted}`;
}

export function buildPriceComparison(
  priceTwd: number,
  lang: LangCode = getActiveLang()
): string {
  const dict = getDict(lang);
  if (priceTwd <= 0) return dict.priceCompFree;
  const locale = getLangMeta(lang).bcp47;
  if (priceTwd < 180) {
    const c1 = Math.max(1, Math.round(priceTwd / 55));
    return interpolate(dict.priceCompSmall, { c1 });
  }
  if (priceTwd < 3000) {
    const c1 = Math.max(1, Math.round(priceTwd / 85));
    const c2 = Math.max(1, Math.round(priceTwd / 180));
    const h = Math.max(0.5, Math.round((priceTwd / 240) * 10) / 10);
    return interpolate(dict.priceCompMid, {
      c1: c1.toLocaleString(locale),
      c2: c2.toLocaleString(locale),
      h,
    });
  }
  const c1 = Math.round(priceTwd / 85);
  const c2 = Math.round(priceTwd / 350);
  const d = Math.max(1, Math.round((priceTwd / 1900) * 10) / 10);
  return interpolate(dict.priceCompLarge, {
    c1: c1.toLocaleString(locale),
    c2: c2.toLocaleString(locale),
    d,
  });
}

export function generateSassyPreliminaryVerdict(
  title: string,
  priceTwd: number,
  reason: string,
  category: RequestCategory,
  lang: LangCode = getActiveLang()
): { aiVerdict: string; aiTone: AiTone } {
  const dict = getDict(lang);
  const combined = `${title} ${reason}`.toLowerCase();

  // Keep rich Taiwanese keyword roasts for zh-TW; use localized preset roasts cleanly for all other locales
  if (lang === 'zh-TW') {
    if (priceTwd <= 100 && /(餓|吃|麵|飯|水|飲料|早餐|宵夜|咖啡)/.test(combined)) {
      return {
        aiVerdict: '這也要開庭審批？判官怕你還沒等到投票結束就先餓暈了，建議速審速決！',
        aiTone: 'absurd',
      };
    }
    if (/(三分鐘熱度|接灰|吃灰|衝動|腦波弱|手癢)/.test(combined)) {
      return {
        aiVerdict: '自己都招認可能三分鐘熱度了！本庭先記上一筆「高度危險」，坐等群眾勸退。',
        aiTone: 'roast',
      };
    }
    if (/(特價|打折|限量|聯名|最後|免運|優惠|促銷)/.test(combined)) {
      return {
        aiVerdict: '經典陷阱偵測！「限量＋特價」＝買了省 0 元、不買現省 100%，請各位判官從嚴審查。',
        aiTone: 'warning',
      };
    }
    if (priceTwd >= 15000) {
      return {
        aiVerdict: `高達 NT$${Math.round(priceTwd).toLocaleString('zh-TW')} 的大額案！建議先冷靜 24 小時，讓陪審團幫你看守荷包。`,
        aiTone: 'warning',
      };
    }
    if (category === 'tech') {
      return {
        aiVerdict: '數碼產品標準定律：今天買了很香，下個月出新款更香，請陪審團評估剛需程度。',
        aiTone: 'roast',
      };
    }
    return {
      aiVerdict: '案件已受理！購買理由聽起來有點道理，又有點像藉口，交給廣場理性判官公決。',
      aiTone: 'roast',
    };
  }

  // Localized verdict for all 21 other languages (zero Chinese mixing!)
  if (priceTwd >= 12000) {
    return { aiVerdict: dict.presetRemarks.reject[1], aiTone: 'warning' };
  }
  if (priceTwd <= 250) {
    return { aiVerdict: dict.presetRemarks.approve[2], aiTone: 'approve_lean' };
  }
  if (/(sale|discount|limited|promo|deal|off|割引|セール|할인|特价|限时)/.test(combined)) {
    return { aiVerdict: dict.presetRemarks.reject[3], aiTone: 'warning' };
  }
  if (category === 'tech' || category === 'fashion') {
    return { aiVerdict: dict.presetRemarks.reject[4], aiTone: 'roast' };
  }
  return { aiVerdict: dict.presetRemarks.reject[0], aiTone: 'roast' };
}

export interface JudgeRankInfo {
  title: string;
  badge: string;
  nextTitle: string | null;
  nextAt: number | null;
  progress: number;
}

export function getJudgeRank(
  totalVotesCast: number,
  lang: LangCode = getActiveLang()
): JudgeRankInfo {
  const rankNames = getDict(lang).judgeRanks;
  const tiers = [
    { min: 0, title: rankNames[0], badge: '📜' },
    { min: 3, title: rankNames[1], badge: '⚖️' },
    { min: 10, title: rankNames[2], badge: '🛡️' },
    { min: 25, title: rankNames[3], badge: '🏛️' },
    { min: 50, title: rankNames[4], badge: '👑' },
  ];

  let idx = 0;
  for (let i = tiers.length - 1; i >= 0; i--) {
    if (totalVotesCast >= tiers[i].min) {
      idx = i;
      break;
    }
  }
  const current = tiers[idx];
  const next = tiers[idx + 1] ?? null;
  const progress = next
    ? Math.min(100, Math.round(((totalVotesCast - current.min) / (next.min - current.min)) * 100))
    : 100;

  return {
    title: current.title,
    badge: current.badge,
    nextTitle: next?.title ?? null,
    nextAt: next?.min ?? null,
    progress,
  };
}

export function generateDefaultAlias(uid: string, lang: LangCode = getActiveLang()): string {
  let hash = 0;
  for (let i = 0; i < uid.length; i++) {
    hash = (hash * 31 + uid.charCodeAt(i)) % 9000000;
  }
  const num = 1000000 + Math.abs(hash);
  return `${getDict(lang).aliasPrefix}${num}`;
}

export function generateInviteCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 8; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export function getExtraRoasts(
  req: ApprovalRequest,
  lang: LangCode = getActiveLang()
): string[] {
  const dict = getDict(lang);
  return [
    req.aiVerdict,
    ...dict.presetRemarks.reject,
    dict.presetRemarks.approve[0],
  ];
}

export interface MoonBlockResult {
  type: 'sheng' | 'xiao' | 'yin' | 'li';
  title: string;
  blocks: string;
  stamp: string;
  message: string;
  subRoast?: string;
}

export function castMoonBlocks(
  req: ApprovalRequest,
  tossAttempt = 1,
  lang: LangCode = getActiveLang()
): MoonBlockResult {
  const dict = getDict(lang);
  const shortTitle = req.title.slice(0, 22);
  const priceLabel = formatMoney(req.price, req.currency, lang);
  const vars = { title: shortTitle, price: priceLabel };

  const subRoast =
    tossAttempt >= 3
      ? `👀 #${tossAttempt} — ${dict.presetRemarks.reject[0]}`
      : undefined;

  const roll = Math.random();

  if (roll < 0.08) {
    return {
      type: 'li',
      title: dict.moonLiTitle,
      blocks: '🥢 🥢',
      stamp: '8% MIRACLE',
      message: interpolate(dict.moonLiMsg, vars),
      subRoast,
    };
  }

  if (roll < 0.42) {
    return {
      type: 'sheng',
      title: dict.moonShengTitle,
      blocks: '🌙 ☀️',
      stamp: dict.stampApproved,
      message: interpolate(dict.moonShengMsg, vars),
      subRoast,
    };
  }

  if (roll < 0.70) {
    return {
      type: 'xiao',
      title: dict.moonXiaoTitle,
      blocks: '☀️ ☀️',
      stamp: dict.reactions.lol,
      message: interpolate(dict.moonXiaoMsg, vars),
      subRoast,
    };
  }

  return {
    type: 'yin',
    title: dict.moonYinTitle,
    blocks: '🌙 🌙',
    stamp: dict.stampRejected,
    message: interpolate(dict.moonYinMsg, vars),
    subRoast,
  };
}

export function formatRelativeTime(createdAt: number, lang: LangCode = getActiveLang()): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - createdAt) / 1000));
  if (diffSec < 60) return tGlobal('timeJustNow', undefined, lang);
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return tGlobal('timeMinsAgo', { n: diffMin }, lang);
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return tGlobal('timeHoursAgo', { n: diffHr }, lang);
  const diffDay = Math.floor(diffHr / 24);
  return tGlobal('timeDaysAgo', { n: diffDay }, lang);
}

export function formatRemaining(
  expiresAt: number,
  lang: LangCode = getActiveLang()
): { label: string; expired: boolean } {
  const diffMs = expiresAt - Date.now();
  if (diffMs <= 0) return { label: tGlobal('remExpired', undefined, lang), expired: true };
  const totalMin = Math.ceil(diffMs / 60000);
  if (totalMin < 60) return { label: tGlobal('remMins', { m: totalMin }, lang), expired: false };
  const hrs = Math.floor(totalMin / 60);
  const mins = totalMin % 60;
  if (hrs >= 24) {
    const days = Math.floor(hrs / 24);
    const remH = hrs % 24;
    return { label: tGlobal('remDays', { d: days, h: remH }, lang), expired: false };
  }
  return { label: tGlobal('remHours', { h: hrs, m: mins }, lang), expired: false };
}

export function getVerdictStatus(
  req: ApprovalRequest,
  lang: LangCode = getActiveLang()
): {
  label: string;
  stampText: string;
  type: 'approved' | 'rejected' | 'pending' | 'tie';
  approvePct: number;
  totalVotes: number;
} {
  const dict = getDict(lang);
  const totalVotes = req.approveCount + req.rejectCount;
  const approvePct = totalVotes === 0 ? 50 : Math.round((req.approveCount / totalVotes) * 100);
  const expired = req.expiresAt <= Date.now();

  if (!expired && totalVotes === 0) {
    return { label: dict.verdictPending, stampText: dict.stampPending, type: 'pending', approvePct: 50, totalVotes };
  }
  if (req.approveCount > req.rejectCount) {
    return {
      label: dict.verdictApproved,
      stampText: dict.stampApproved,
      type: 'approved',
      approvePct,
      totalVotes,
    };
  }
  if (req.rejectCount > req.approveCount) {
    return {
      label: dict.verdictRejected,
      stampText: dict.stampRejected,
      type: 'rejected',
      approvePct,
      totalVotes,
    };
  }
  return {
    label: dict.verdictTie,
    stampText: dict.stampTie,
    type: 'tie',
    approvePct: 50,
    totalVotes,
  };
}

export function downloadVerdictPosterPng(
  req: ApprovalRequest,
  topRemark?: string,
  lang: LangCode = getActiveLang()
): void {
  const canvas = document.createElement('canvas');
  const width = 900;
  const height = 1160;
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const dict = getDict(lang);
  const verdict = getVerdictStatus(req, lang);

  ctx.fillStyle = '#FFFBF2';
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = '#00A878';
  ctx.lineWidth = 6;
  ctx.strokeRect(36, 36, width - 72, height - 72);
  ctx.lineWidth = 2;
  ctx.strokeRect(48, 48, width - 96, height - 96);

  ctx.fillStyle = '#00A878';
  ctx.font = '900 40px "Noto Serif TC", Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(dict.posterTitle, width / 2, 130);

  ctx.fillStyle = '#6B7772';
  ctx.font = '500 22px "Noto Sans TC", system-ui, sans-serif';
  const subLine = `${interpolate(dict.posterCaseNo, { id: req.id.slice(0, 8).toUpperCase() })}  |  ${interpolate(dict.posterApplicant, { name: req.authorAlias })}`;
  ctx.fillText(subLine, width / 2, 178);

  ctx.strokeStyle = '#D8DDD9';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(84, 212);
  ctx.lineTo(width - 84, 212);
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(84, 244, width - 168, 340);
  ctx.strokeStyle = '#E5E7E3';
  ctx.lineWidth = 2;
  ctx.strokeRect(84, 244, width - 168, 340);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#73807A';
  ctx.font = '600 22px "Noto Sans TC", system-ui, sans-serif';
  ctx.fillText(dict.posterItemLabel, 120, 296);

  ctx.fillStyle = '#18181B';
  ctx.font = '800 34px "Noto Sans TC", system-ui, sans-serif';
  ctx.fillText(req.title.slice(0, 26), 120, 352);

  ctx.fillStyle = '#FF4D3D';
  ctx.font = '800 48px "Noto Sans TC", system-ui, sans-serif';
  ctx.fillText(formatMoney(req.price, req.currency, lang), 120, 422);

  ctx.fillStyle = '#5D6B65';
  ctx.font = '500 22px "Noto Sans TC", system-ui, sans-serif';
  ctx.fillText(req.priceComparison, 120, 468);

  ctx.fillStyle = '#2E3A35';
  ctx.font = '500 24px "Noto Sans TC", system-ui, sans-serif';
  wrapText(ctx, `${dict.reasonTag}: ${req.reason}`, 120, 518, width - 240, 34, 2);

  ctx.fillStyle = '#FFF8D6';
  ctx.fillRect(84, 616, width - 168, 120);
  ctx.fillStyle = '#92400E';
  ctx.font = '700 22px "Noto Sans TC", system-ui, sans-serif';
  ctx.fillText(`⚖️ ${dict.roastInitial}`, 120, 656);
  ctx.fillStyle = '#5C441E';
  ctx.font = '500 22px "Noto Sans TC", system-ui, sans-serif';
  wrapText(ctx, req.aiVerdict, 120, 692, width - 240, 30, 2);

  ctx.fillStyle = '#18181B';
  ctx.font = '700 26px "Noto Sans TC", system-ui, sans-serif';
  ctx.fillText(interpolate(dict.votesSummary, { total: verdict.totalVotes }), 84, 800);

  const barX = 84;
  const barY = 824;
  const barW = width - 168;
  const barH = 26;
  ctx.fillStyle = '#FFD9D4';
  ctx.fillRect(barX, barY, barW, barH);
  ctx.fillStyle = '#00A878';
  ctx.fillRect(barX, barY, Math.round((barW * verdict.approvePct) / 100), barH);

  ctx.fillStyle = '#00A878';
  ctx.font = '700 24px "Noto Sans TC", system-ui, sans-serif';
  ctx.fillText(interpolate(dict.approveShort, { pct: verdict.approvePct }), 84, 888);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#FF4D3D';
  ctx.fillText(interpolate(dict.rejectShort, { pct: 100 - verdict.approvePct }), width - 84, 888);

  ctx.textAlign = 'left';
  if (topRemark) {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(84, 926, width - 168, 108);
    ctx.strokeStyle = '#E5E7E3';
    ctx.strokeRect(84, 926, width - 168, 108);
    ctx.fillStyle = '#6B7772';
    ctx.font = '600 20px "Noto Sans TC", system-ui, sans-serif';
    ctx.fillText(dict.writeRemarkTitle, 114, 964);
    ctx.fillStyle = '#18181B';
    ctx.font = '600 24px "Noto Sans TC", system-ui, sans-serif';
    wrapText(ctx, `“${topRemark}”`, 114, 1004, width - 228, 30, 1);
  }

  ctx.save();
  ctx.translate(width - 210, 410);
  ctx.rotate((-14 * Math.PI) / 180);
  const stampColor =
    verdict.type === 'approved' ? '#00A878' : verdict.type === 'rejected' ? '#FF4D3D' : '#B45309';
  ctx.strokeStyle = stampColor;
  ctx.fillStyle = stampColor;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(0, 0, 108, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 94, 0, Math.PI * 2);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.font = '900 28px "Noto Serif TC", Georgia, serif';
  ctx.fillText(verdict.stampText.slice(0, 12), 0, 10);
  ctx.restore();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#8A948F';
  ctx.font = '500 20px "Noto Sans TC", system-ui, sans-serif';
  ctx.fillText(`${dict.brandName} · spend-court.cloud.run`, width / 2, height - 68);

  const link = document.createElement('a');
  link.download = `spend-court-verdict-${req.id.slice(0, 8)}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines: number
): void {
  let line = '';
  let lineCount = 0;
  for (let i = 0; i < text.length; i++) {
    const testLine = line + text[i];
    if (ctx.measureText(testLine).width > maxWidth && line.length > 0) {
      lineCount++;
      if (lineCount >= maxLines) {
        ctx.fillText(line.slice(0, -1) + '…', x, y);
        return;
      }
      ctx.fillText(line, x, y);
      line = text[i];
      y += lineHeight;
    } else {
      line = testLine;
    }
  }
  if (line) ctx.fillText(line, x, y);
}

// 呼叫 server 端 /api/ai-verdict（Cloudflare Workers AI，失敗/無憑證時 server 回 template fallback）
// 只有 source === 'cloudflare-workers-ai' 才採用；回傳 null 時呼叫端改用 rule-based 模板，不阻斷建案
export async function fetchCloudflareAiVerdict(item: string, priceTwd: number, reason: string): Promise<string | null> {
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 6000);
    const resp = await fetch('/api/ai-verdict', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ item, priceTwd, reason }),
      signal: ctrl.signal,
    });
    clearTimeout(timer);
    if (!resp.ok) return null;
    const data = (await resp.json()) as { source?: string; verdict?: string };
    return data?.source === 'cloudflare-workers-ai' && data.verdict ? data.verdict.slice(0, 240) : null;
  } catch {
    return null;
  }
}
