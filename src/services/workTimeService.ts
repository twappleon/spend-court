import type { CurrencyCode } from '../types';
import { toTwd } from '../utils/judgeEngine';
import { getActiveLang, tGlobal, type LangCode } from '../i18n';

export type WageMode = 'hourly' | 'daily' | 'monthly';

export interface WageProfile {
  mode: WageMode;
  amount: number;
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
      mode:
        parsed.mode === 'hourly' || parsed.mode === 'daily' || parsed.mode === 'monthly'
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
    // ignore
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

export function formatWorkDuration(
  totalMinutes: number,
  hoursPerDay = 8,
  lang: LangCode = getActiveLang()
): {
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
    const label = tGlobal('wtDurationDays', { d: days, h: hours }, lang);
    return { compact: label, full: label };
  }
  if (hours >= 1) {
    const label = tGlobal('wtDurationHours', { h: hours, m: mins }, lang);
    return { compact: label, full: label };
  }
  const label = tGlobal('wtDurationMins', { m: mins }, lang);
  return { compact: label, full: label };
}

export function computeWorkCost(
  priceTwd: number,
  wage: WageProfile,
  lang: LangCode = getActiveLang()
): WorkCostBreakdown {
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

  const { compact, full } = formatWorkDuration(totalMinutes, hpd, lang);

  let roast: string;
  if (pctOfMonth >= 100) {
    roast = tGlobal('wtRoastExtreme', { m: (totalHours / monthlyHours).toFixed(1) }, lang);
  } else if (pctOfMonth >= 30) {
    roast = tGlobal('wtRoastHigh', { pct: Math.round(pctOfMonth) }, lang);
  } else if (workDays >= 2) {
    roast = tGlobal('wtRoastDays', { d: workDays }, lang);
  } else if (totalHours >= 3) {
    roast = tGlobal('wtRoastHours', { time: compact }, lang);
  } else {
    roast = tGlobal('wtRoastSmall', { time: compact }, lang);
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
