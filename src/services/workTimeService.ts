import type { CurrencyCode } from '../types';
import { toTwd } from '../utils/judgeEngine';

export type WageMode = 'hourly' | 'daily' | 'monthly';

export interface WageProfile {
  mode: WageMode;
  amount: number; // stored in TWD equivalent or user's chosen currency
  currency: CurrencyCode;
  hoursPerDay: number;
  daysPerMonth: number;
  configured: boolean;
}

export interface FrozenItem {
  id: string;
  title: string;
  price: number;
  currency: CurrencyCode;
  priceTwd: number;
  workMinutes: number;
  createdAt: number;
  unlockAt: number;
  waitHours: number;
}

export interface SavedLifeItem {
  id: string;
  title: string;
  price: number;
  currency: CurrencyCode;
  priceTwd: number;
  workMinutes: number;
  savedAt: number;
}

export interface WorkCostBreakdown {
  hourlyTwd: number;
  totalMinutes: number;
  totalHours: number;
  workDays: number;
  hoursRemainder: number;
  minutesRemainder: number;
  pctOfMonth: number;
  compactLabel: string;
  fullLabel: string;
  roast: string;
}

const WAGE_KEY = 'spend_court_wage_v1';
const FROZEN_KEY = 'spend_court_frozen_v1';
const SAVED_KEY = 'spend_court_saved_life_v1';

export const DEFAULT_WAGE_PROFILE: WageProfile = {
  mode: 'monthly',
  amount: 42000,
  currency: 'TWD',
  hoursPerDay: 8,
  daysPerMonth: 22,
  configured: false,
};

export function loadWageProfile(): WageProfile {
  try {
    const raw = localStorage.getItem(WAGE_KEY);
    if (!raw) return DEFAULT_WAGE_PROFILE;
    const parsed = JSON.parse(raw) as Partial<WageProfile>;
    return {
      mode: parsed.mode === 'hourly' || parsed.mode === 'daily' || parsed.mode === 'monthly'
        ? parsed.mode
        : 'monthly',
      amount: typeof parsed.amount === 'number' && parsed.amount > 0 ? parsed.amount : 42000,
      currency: parsed.currency ?? 'TWD',
      hoursPerDay:
        typeof parsed.hoursPerDay === 'number' && parsed.hoursPerDay >= 1 && parsed.hoursPerDay <= 16
          ? parsed.hoursPerDay
          : 8,
      daysPerMonth:
        typeof parsed.daysPerMonth === 'number' && parsed.daysPerMonth >= 1 && parsed.daysPerMonth <= 31
          ? parsed.daysPerMonth
          : 22,
      configured: Boolean(parsed.configured),
    };
  } catch {
    return DEFAULT_WAGE_PROFILE;
  }
}

export function saveWageProfile(profile: WageProfile): void {
  try {
    localStorage.setItem(WAGE_KEY, JSON.stringify(profile));
  } catch {
    // ignore storage quota errors
  }
}

export function loadFrozenItems(): FrozenItem[] {
  try {
    const raw = localStorage.getItem(FROZEN_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as FrozenItem[]) : [];
  } catch {
    return [];
  }
}

export function saveFrozenItems(items: FrozenItem[]): void {
  try {
    localStorage.setItem(FROZEN_KEY, JSON.stringify(items.slice(0, 50)));
  } catch {
    // ignore
  }
}

export function loadSavedLifeItems(): SavedLifeItem[] {
  try {
    const raw = localStorage.getItem(SAVED_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SavedLifeItem[]) : [];
  } catch {
    return [];
  }
}

export function saveSavedLifeItems(items: SavedLifeItem[]): void {
  try {
    localStorage.setItem(SAVED_KEY, JSON.stringify(items.slice(0, 100)));
  } catch {
    // ignore
  }
}

export function getHourlyWageTwd(wage: WageProfile): number {
  const amountTwd = Math.max(1, toTwd(wage.amount, wage.currency));
  const hpd = Math.max(1, wage.hoursPerDay || 8);
  const dpm = Math.max(1, wage.daysPerMonth || 22);
  if (wage.mode === 'hourly') return amountTwd;
  if (wage.mode === 'daily') return amountTwd / hpd;
  return amountTwd / (hpd * dpm);
}

export function formatWorkDuration(totalMinutes: number, hoursPerDay = 8): {
  compact: string;
  full: string;
} {
  const safeMins = Math.max(1, Math.round(totalMinutes));
  const minsPerDay = Math.max(60, Math.round(hoursPerDay * 60));
  const days = Math.floor(safeMins / minsPerDay);
  const remAfterDays = safeMins % minsPerDay;
  const hours = Math.floor(remAfterDays / 60);
  const mins = remAfterDays % 60;

  if (days >= 1) {
    const compact = hours > 0 ? `${days}天${hours}小時` : `${days}天班`;
    const full =
      hours > 0 && mins > 0
        ? `${days} 天 ${hours} 小時 ${mins} 分鐘`
        : hours > 0
        ? `${days} 天 ${hours} 小時`
        : `${days} 天整`;
    return { compact, full };
  }
  if (hours >= 1) {
    const compact = mins >= 10 ? `${hours}h${mins}m` : `${hours}小時`;
    const full = mins > 0 ? `${hours} 小時 ${mins} 分鐘` : `${hours} 小時`;
    return { compact, full };
  }
  return { compact: `${mins}分鐘`, full: `${mins} 分鐘` };
}

export function computeWorkCost(priceTwd: number, wage: WageProfile): WorkCostBreakdown {
  const hourlyTwd = Math.max(1, getHourlyWageTwd(wage));
  const hpd = Math.max(1, wage.hoursPerDay || 8);
  const dpm = Math.max(1, wage.daysPerMonth || 22);
  const totalHours = Math.max(0, priceTwd) / hourlyTwd;
  const totalMinutes = Math.max(1, Math.round(totalHours * 60));
  const minsPerDay = hpd * 60;
  const workDays = Math.floor(totalMinutes / minsPerDay);
  const remAfterDays = totalMinutes % minsPerDay;
  const hoursRemainder = Math.floor(remAfterDays / 60);
  const minutesRemainder = remAfterDays % 60;
  const monthlyHours = hpd * dpm;
  const pctOfMonth = Math.round((totalHours / monthlyHours) * 1000) / 10;

  const { compact, full } = formatWorkDuration(totalMinutes, hpd);

  let roast: string;
  if (pctOfMonth >= 100) {
    roast = `🚨 醒醒！這東西要燒掉你整整 ${(totalHours / monthlyHours).toFixed(1)} 個月的賣命薪水，老闆最愛你這樣一直加班！`;
  } else if (pctOfMonth >= 30) {
    roast = `💀 等於這個月將近 ${Math.round(pctOfMonth)}% 的上班時間都在幫賣家打工，你真的甘願嗎？`;
  } else if (workDays >= 2) {
    roast = `😵 為了它要連上 ${workDays} 天班忍受開會與通勤！先冷凍 72 小時冷靜一下吧。`;
  } else if (totalHours >= 3) {
    roast = `⏰ 半天班直接蒸發！問自己一句：這東西帶來的快樂，有超過你忍耐上班 ${compact} 的痛苦嗎？`;
  } else {
    roast = `🫧 相當於摸魚＋努力上班 ${compact} 的代價。雖然不算天價，但積少成多月底還是會變乞丐超人！`;
  }

  return {
    hourlyTwd,
    totalMinutes,
    totalHours,
    workDays,
    hoursRemainder,
    minutesRemainder,
    pctOfMonth,
    compactLabel: compact,
    fullLabel: full,
    roast,
  };
}
