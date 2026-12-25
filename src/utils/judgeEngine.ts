import type { AiTone, ApprovalRequest, CurrencyCode, RequestCategory, VoteDecision } from '../types';

export interface CurrencyMeta {
  code: CurrencyCode;
  symbol: string;
  label: string;
  rateToTwd: number;
}

export const CURRENCIES: Record<CurrencyCode, CurrencyMeta> = {
  TWD: { code: 'TWD', symbol: 'NT$', label: '台幣 NT$', rateToTwd: 1 },
  HKD: { code: 'HKD', symbol: 'HK$', label: '港幣 HK$', rateToTwd: 4.15 },
  CNY: { code: 'CNY', symbol: '¥', label: '人民幣 ¥', rateToTwd: 4.45 },
  USD: { code: 'USD', symbol: 'US$', label: '美金 US$', rateToTwd: 32.5 },
  JPY: { code: 'JPY', symbol: 'JP¥', label: '日圓 JP¥', rateToTwd: 0.215 },
};

export const CURRENCY_LIST: CurrencyMeta[] = Object.values(CURRENCIES);

export interface CategoryMeta {
  id: RequestCategory;
  label: string;
  emoji: string;
}

export const CATEGORIES: Record<RequestCategory, CategoryMeta> = {
  tiny_absurd: { id: 'tiny_absurd', label: '離譜小額', emoji: '🍜' },
  big_impulse: { id: 'big_impulse', label: '衝動大額', emoji: '🔥' },
  tech: { id: 'tech', label: '3C 數碼', emoji: '🎮' },
  food: { id: 'food', label: '吃喝玩樂', emoji: '🧋' },
  fashion: { id: 'fashion', label: '服飾美妝', emoji: '👟' },
  lifestyle: { id: 'lifestyle', label: '生活雜物', emoji: '🛋️' },
};

export const CATEGORY_LIST: CategoryMeta[] = Object.values(CATEGORIES);

export const PRESET_REMARKS: Record<VoteDecision, string[]> = {
  approve: [
    '這不買對不起自己！准了！',
    '人生苦短，開心最重要，買！',
    '才這點錢別折磨自己了，快去！',
    '早買早享受，晚買享折扣不如現在買',
    '理由充分，本庭特准放行！',
  ],
  reject: [
    '冷靜！這就是標準的三分鐘熱度！',
    '吃土警告！你月底會感謝我的',
    '先放購物車三天，三天後你根本忘記它',
    '商家最愛你這種衝動消費者，駁回！',
    '買回來只會接灰，幫你把錢包鎖起來',
  ],
};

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

export function formatMoney(price: number, currency: CurrencyCode): string {
  const meta = CURRENCIES[currency] ?? CURRENCIES.TWD;
  const formatted = Number.isInteger(price)
    ? price.toLocaleString('zh-TW')
    : price.toLocaleString('zh-TW', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  return `${meta.symbol}${formatted}`;
}

export function buildPriceComparison(priceTwd: number): string {
  if (priceTwd <= 0) return '幾乎免費，但還是得過本庭這關';
  if (priceTwd < 65) {
    const teaEggs = Math.max(1, Math.round(priceTwd / 13));
    return `約 ${teaEggs} 顆超商茶葉蛋的身價`;
  }
  if (priceTwd < 300) {
    const boba = Math.max(1, Math.round((priceTwd / 65) * 10) / 10);
    const noodles = Math.max(1, Math.round((priceTwd / 50) * 10) / 10);
    return `約 ${boba} 杯珍奶 · ${noodles} 碗乾麵`;
  }
  if (priceTwd < 3000) {
    const boba = Math.round(priceTwd / 65);
    const bento = Math.round(priceTwd / 120);
    const hours = Math.max(1, Math.round((priceTwd / 190) * 10) / 10);
    return `約 ${boba} 杯珍奶 · ${bento} 個雞腿便當 · ${hours} 小時工時`;
  }
  const boba = Math.round(priceTwd / 65);
  const beefNoodles = Math.round(priceTwd / 180);
  const workDays = Math.max(1, Math.round((priceTwd / 1520) * 10) / 10);
  return `約 ${boba.toLocaleString('zh-TW')} 杯珍奶 · ${beefNoodles.toLocaleString('zh-TW')} 碗牛肉麵 · ${workDays} 天工資`;
}

export function generateSassyPreliminaryVerdict(
  title: string,
  priceTwd: number,
  reason: string,
  category: RequestCategory
): { aiVerdict: string; aiTone: AiTone } {
  const combined = `${title} ${reason}`.toLowerCase();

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
  if (/(半夜|深夜|凌晨|壓力|加班|犒賞|發薪|辛苦)/.test(combined)) {
    return {
      aiVerdict: '報復性消費雷達大響！深夜跟剛領薪水做的決定，隔天早上後悔率高達 87%。',
      aiTone: 'roast',
    };
  }
  if (/(健身|運動|學習|課程|書|英文|吉他|相機)/.test(combined)) {
    return {
      aiVerdict: '「買了就會變自律」幻覺警報！本庭溫馨提醒：買裝備不等於開始執行。',
      aiTone: 'warning',
    };
  }
  if (priceTwd >= 15000) {
    return {
      aiVerdict: `高達 NT$${Math.round(priceTwd).toLocaleString('zh-TW')} 的大額案！建議先冷靜 24 小時，讓陪審團幫你看守荷包。`,
      aiTone: 'warning',
    };
  }
  if (priceTwd <= 150) {
    return {
      aiVerdict: '金額雖小但儀式感不能少！本庭欣賞你連百元消費都要開庭的自律精神。',
      aiTone: 'approve_lean',
    };
  }
  if (category === 'tech') {
    return {
      aiVerdict: '數碼產品標準定律：今天買了很香，下個月出新款更香，請陪審團評估剛需程度。',
      aiTone: 'roast',
    };
  }
  if (category === 'fashion') {
    return {
      aiVerdict: '衣櫃定律警告：總覺得少一件，結果買回家還是天天穿那三套，請諸位判官明察！',
      aiTone: 'roast',
    };
  }
  return {
    aiVerdict: '案件已受理！購買理由聽起來有點道理，又有點像藉口，交給廣場理性判官公決。',
    aiTone: 'roast',
  };
}

export interface JudgeRankInfo {
  title: string;
  badge: string;
  nextTitle: string | null;
  nextAt: number | null;
  progress: number;
}

export function getJudgeRank(totalVotesCast: number): JudgeRankInfo {
  const tiers = [
    { min: 0, title: '實習書記官', badge: '📜' },
    { min: 3, title: '初階判官', badge: '⚖️' },
    { min: 10, title: '鐵面御史', badge: '🛡️' },
    { min: 25, title: '大理寺少卿', badge: '🏛️' },
    { min: 50, title: '終極錢包守護神', badge: '👑' },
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

export function generateDefaultAlias(uid: string): string {
  let hash = 0;
  for (let i = 0; i < uid.length; i++) {
    hash = (hash * 31 + uid.charCodeAt(i)) % 9000000;
  }
  const num = 1000000 + Math.abs(hash);
  return `理性消費者${num}`;
}

export function generateInviteCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 8; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export function getExtraRoasts(req: ApprovalRequest): string[] {
  const pool: string[] = [req.aiVerdict];
  if (req.priceTwd <= 100) {
    pool.push(
      '為了這點銅板價動用整個陪審團，你的時間成本早就超過商品價格了！',
      '判官宣布：這筆金額連發票中獎都嫌小，快去買別折磨自己了。',
      '你再猶豫五分鐘，路邊停車費都比這筆貴。'
    );
  } else if (req.priceTwd >= 10000) {
    pool.push(
      '深呼吸十秒！想想月底看到信用卡帳單時，那種心臟漏一拍的感覺。',
      `這筆錢放著不動，過一個月你還是會有 NT$${Math.round(req.priceTwd).toLocaleString('zh-TW')}；買了就只剩一個箱子。`,
      '建議先把它加入購物車放滿 72 小時，你會奇蹟似地發現自己根本不需要它。'
    );
  } else {
    pool.push(
      '本庭查閱你過往紀錄：上次說「買了會常用」的那個東西現在還躺在角落吧？',
      '商家心理學第一課：讓你覺得「現在不買就虧了」，其實不買才現賺 100%！',
      '如果你必須寫理由說服陌生人，代表你內心其實已經知道答案了（笑）。'
    );
  }

  if (req.category === 'food') {
    pool.push('吃進肚子裡的熱量不會背叛你，但明天早上的體重計會。');
  } else if (req.category === 'tech') {
    pool.push('3C 鐵律：你今天下單，下週就會發表新款而且還降價。');
  } else if (req.category === 'fashion') {
    pool.push('衣櫃裡已經有十件長得幾乎一樣的衣服正在盯著你看。');
  } else if (req.category === 'lifestyle') {
    pool.push('看起來超療癒，但買回家兩週後大機率變成「高級積灰擺飾」。');
  }
  return pool;
}

export interface MoonBlockResult {
  type: 'sheng' | 'xiao' | 'yin' | 'li';
  title: string;
  blocks: string;
  stamp: string;
  message: string;
  subRoast?: string;
}

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function castMoonBlocks(req: ApprovalRequest, tossAttempt = 1): MoonBlockResult {
  const shortTitle = req.title.slice(0, 14);
  const priceLabel = formatMoney(req.price, req.currency);

  const subRoast =
    tossAttempt === 3
      ? '👀 神明斜眼看你：已經連擲 3 次了，你是不是打算擲到聖筊為止？'
      : tossAttempt >= 4
      ? `🚨 抓包！連續請示 ${tossAttempt} 次！神明無奈嘆氣：「算了你愛買就買吧，卡費自己扛…」`
      : undefined;

  const roll = Math.random();

  // 8% hilarious miracle: Standing Block (立筊)
  if (roll < 0.08) {
    return {
      type: 'li',
      title: '🏆 立筊神蹟！！筊杯直接站起來了！',
      blocks: '🥢 🥢',
      stamp: '百年奇蹟',
      message: `神明看到「${shortTitle}（${priceLabel}）」當場震驚到把筊杯垂直立在地上！不管買不買，快截圖發 Threads 炫耀你擲出立筊！`,
      subRoast,
    };
  }

  // 34% 聖筊
  if (roll < 0.42) {
    const lines = [
      `神明點頭如搗蒜：「${priceLabel} 不花，下輩子是要帶去陰間買珍奶嗎？買！」`,
      `媽祖託夢表示：「${shortTitle}」准奏！但買回來如果接灰超過兩週，明年記得回來安太歲！`,
      `財神爺雙手贊成：錢沒有不見，只是變成你喜歡的形狀（溫馨提醒：下個月卡費還是要繳）。`,
      `月老路過順手幫蓋章：反正沒對象幫花錢，不如對自己好一點，准買！`,
    ];
    return {
      type: 'sheng',
      title: '聖筊！天意准買',
      blocks: '🌙 ☀️',
      stamp: '神明特准',
      message: pickRandom(lines),
      subRoast,
    };
  }

  // 28% 笑筊
  if (roll < 0.70) {
    const lines = [
      '神明笑到從神壇滾下來：你購物車都按到結帳畫面了還假裝來問我？演給誰看啊！',
      '神明捂嘴狂笑：我剛偷看了一下你的銀行餘額…噗哈哈哈，你確定要我在大家面前唸出來？',
      `神明翻白眼笑噴：花 ${priceLabel} 也要來勞師動眾請示天庭，你其實根本早就想買了吧！`,
      '神明笑到拍桌：理由寫得像論文一樣認真，結果全篇翻譯只有兩個字——「想要」！',
    ];
    return {
      type: 'xiao',
      title: '笑筊！神明笑到不行',
      blocks: '☀️ ☀️',
      stamp: '神明大笑',
      message: pickRandom(lines),
      subRoast,
    };
  }

  // 30% 陰筊
  const yinLines = [
    `神明怒摔筊杯！天庭防剁手小組已緊急凍結「${shortTitle}」，立刻放下手機去喝溫開水！`,
    `財神爺直接把門反鎖：再花這筆 ${priceLabel}，月底你連超商 65 折即期品都搶不到！`,
    '神明嚴厲警告：上次那件說「買了會常用」的東西還在角落吃灰哭泣，不准再帶新玩具回家！',
    '玉皇大帝親自蓋上駁回大印：施主，你缺的不是這個商品，是下個月的房租與理智！',
  ];
  return {
    type: 'yin',
    title: '陰筊！神明怒喊別買',
    blocks: '🌙 🌙',
    stamp: '天庭駁回',
    message: pickRandom(yinLines),
    subRoast,
  };
}

export function formatRelativeTime(createdAt: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - createdAt) / 1000));
  if (diffSec < 60) return '剛剛';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} 分鐘前`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} 小時前`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay} 天前`;
}

export function formatRemaining(expiresAt: number): { label: string; expired: boolean } {
  const diffMs = expiresAt - Date.now();
  if (diffMs <= 0) return { label: '審批已結案', expired: true };
  const totalMin = Math.ceil(diffMs / 60000);
  if (totalMin < 60) return { label: `剩餘 ${totalMin} 分鐘`, expired: false };
  const hrs = Math.floor(totalMin / 60);
  const mins = totalMin % 60;
  if (hrs >= 24) {
    const days = Math.floor(hrs / 24);
    const remH = hrs % 24;
    return { label: remH > 0 ? `剩餘 ${days} 天 ${remH} 小時` : `剩餘 ${days} 天`, expired: false };
  }
  return { label: mins > 0 ? `剩餘 ${hrs} 小時 ${mins} 分` : `剩餘 ${hrs} 小時`, expired: false };
}

export function getVerdictStatus(req: ApprovalRequest): {
  label: string;
  stampText: string;
  type: 'approved' | 'rejected' | 'pending' | 'tie';
  approvePct: number;
  totalVotes: number;
} {
  const totalVotes = req.approveCount + req.rejectCount;
  const approvePct = totalVotes === 0 ? 50 : Math.round((req.approveCount / totalVotes) * 100);
  const expired = req.expiresAt <= Date.now();

  if (!expired && totalVotes === 0) {
    return { label: '等待判官開審', stampText: '開庭審理中', type: 'pending', approvePct: 50, totalVotes };
  }
  if (req.approveCount > req.rejectCount) {
    return {
      label: expired ? '最終判決：准予購買' : '目前風向：傾向通過',
      stampText: '准予購買',
      type: 'approved',
      approvePct,
      totalVotes,
    };
  }
  if (req.rejectCount > req.approveCount) {
    return {
      label: expired ? '最終判決：駁回！冷靜' : '目前風向：多數勸退',
      stampText: '駁回！冷靜',
      type: 'rejected',
      approvePct,
      totalVotes,
    };
  }
  return {
    label: expired ? '最終判決：勢均力敵' : '目前風向：勢均力敵',
    stampText: '平手重審',
    type: 'tie',
    approvePct: 50,
    totalVotes,
  };
}

export function downloadVerdictPosterPng(req: ApprovalRequest, topRemark?: string): void {
  const canvas = document.createElement('canvas');
  const width = 900;
  const height = 1160;
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const verdict = getVerdictStatus(req);

  // Warm parchment background
  ctx.fillStyle = '#FFFBF2';
  ctx.fillRect(0, 0, width, height);

  // Outer double border
  ctx.strokeStyle = '#00A878';
  ctx.lineWidth = 6;
  ctx.strokeRect(36, 36, width - 72, height - 72);
  ctx.lineWidth = 2;
  ctx.strokeRect(48, 48, width - 96, height - 96);

  // Header
  ctx.fillStyle = '#00A878';
  ctx.font = '900 44px "Noto Serif TC", serif';
  ctx.textAlign = 'center';
  ctx.fillText('消費法庭 · 消費審批判決書', width / 2, 130);

  ctx.fillStyle = '#6B7772';
  ctx.font = '500 22px "Noto Sans TC", sans-serif';
  ctx.fillText(`案號：WJ-${req.id.slice(0, 8).toUpperCase()}  ｜  申請人：${req.authorAlias}`, width / 2, 178);

  // Divider
  ctx.strokeStyle = '#D8DDD9';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(84, 212);
  ctx.lineTo(width - 84, 212);
  ctx.stroke();

  // Item card
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(84, 244, width - 168, 340);
  ctx.strokeStyle = '#E5E7E3';
  ctx.lineWidth = 2;
  ctx.strokeRect(84, 244, width - 168, 340);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#73807A';
  ctx.font = '600 22px "Noto Sans TC", sans-serif';
  ctx.fillText('申請購買項目', 120, 296);

  ctx.fillStyle = '#18181B';
  ctx.font = '800 38px "Noto Sans TC", sans-serif';
  ctx.fillText(req.title.slice(0, 22), 120, 352);

  ctx.fillStyle = '#FF4D3D';
  ctx.font = '800 48px "Noto Sans TC", sans-serif';
  ctx.fillText(formatMoney(req.price, req.currency), 120, 422);

  ctx.fillStyle = '#5D6B65';
  ctx.font = '500 22px "Noto Sans TC", sans-serif';
  ctx.fillText(`物價換算：${req.priceComparison}`, 120, 468);

  ctx.fillStyle = '#2E3A35';
  ctx.font = '500 24px "Noto Sans TC", sans-serif';
  const reasonLine = `購買理由：${req.reason}`;
  wrapText(ctx, reasonLine, 120, 518, width - 240, 34, 2);

  // Preliminary roast box
  ctx.fillStyle = '#FFF8D6';
  ctx.fillRect(84, 616, width - 168, 120);
  ctx.fillStyle = '#92400E';
  ctx.font = '700 22px "Noto Sans TC", sans-serif';
  ctx.fillText('⚖️ 毒舌初審評語', 120, 656);
  ctx.fillStyle = '#5C441E';
  ctx.font = '500 22px "Noto Sans TC", sans-serif';
  wrapText(ctx, req.aiVerdict, 120, 692, width - 240, 30, 2);

  // Vote bar
  ctx.fillStyle = '#18181B';
  ctx.font = '700 26px "Noto Sans TC", sans-serif';
  ctx.fillText(`陪審團表態（共 ${verdict.totalVotes} 人）`, 84, 800);

  const barX = 84;
  const barY = 824;
  const barW = width - 168;
  const barH = 26;
  ctx.fillStyle = '#FFD9D4';
  ctx.fillRect(barX, barY, barW, barH);
  ctx.fillStyle = '#00A878';
  ctx.fillRect(barX, barY, Math.round((barW * verdict.approvePct) / 100), barH);

  ctx.fillStyle = '#00A878';
  ctx.font = '700 24px "Noto Sans TC", sans-serif';
  ctx.fillText(`通過 ${req.approveCount} 票 (${verdict.approvePct}%)`, 84, 888);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#FF4D3D';
  ctx.fillText(`駁回 ${req.rejectCount} 票 (${100 - verdict.approvePct}%)`, width - 84, 888);

  // Top remark
  ctx.textAlign = 'left';
  if (topRemark) {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(84, 926, width - 168, 108);
    ctx.strokeStyle = '#E5E7E3';
    ctx.strokeRect(84, 926, width - 168, 108);
    ctx.fillStyle = '#6B7772';
    ctx.font = '600 20px "Noto Sans TC", sans-serif';
    ctx.fillText('精選判官一言', 114, 964);
    ctx.fillStyle = '#18181B';
    ctx.font = '600 24px "Noto Sans TC", sans-serif';
    wrapText(ctx, `「${topRemark}」`, 114, 1004, width - 228, 30, 1);
  }

  // Official Stamp
  ctx.save();
  ctx.translate(width - 210, 410);
  ctx.rotate((-14 * Math.PI) / 180);
  const stampColor = verdict.type === 'approved' ? '#00A878' : verdict.type === 'rejected' ? '#FF4D3D' : '#B45309';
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
  ctx.font = '900 34px "Noto Serif TC", serif';
  ctx.fillText(verdict.stampText, 0, 12);
  ctx.restore();

  // Footer
  ctx.textAlign = 'center';
  ctx.fillStyle = '#8A948F';
  ctx.font = '500 20px "Noto Sans TC", sans-serif';
  ctx.fillText('消費法庭 · 理性消費陪審團', width / 2, height - 68);

  const link = document.createElement('a');
  link.download = `消費法庭判決書-${req.title.slice(0, 10)}.png`;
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
