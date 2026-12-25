import React, { useEffect, useMemo, useState } from 'react';
import {
  Clock,
  Download,
  Gavel,
  PauseCircle,
  Puzzle,
  ShieldCheck,
  Snowflake,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { CurrencyCode } from '../types';
import { CURRENCY_LIST, buildPriceComparison, formatMoney, toTwd } from '../utils/judgeEngine';
import {
  computeWorkCost,
  formatWorkDuration,
  type FrozenItem,
  type SavedLifeItem,
  type WageMode,
  type WageProfile,
} from '../services/workTimeService';
import { playGavelStamp, playTempleChime } from '../utils/soundEffects';
import { trackEvent } from '../services/analyticsService';
import {
  CREATOR_STICKER,
  computeCompoundProjection,
  getLineStickerPreviewUrl,
  getLineStickerStoreUrl,
  getOptionalInvestGuide,
  getOptionalTipJar,
  trackMonetizeClick,
} from '../utils/monetization';

interface WorkTimeInhibitorModalProps {
  wage: WageProfile;
  frozenItems: FrozenItem[];
  savedItems: SavedLifeItem[];
  defaultCurrency: CurrencyCode;
  onUpdateWage: (next: WageProfile) => void;
  onAddFrozen: (item: FrozenItem) => void;
  onRemoveFrozen: (id: string) => void;
  onSkipAndSave: (item: SavedLifeItem, fromFrozenId?: string) => void;
  onRemoveSaved: (id: string) => void;
  onSendToCourt: (payload: {
    title: string;
    price: number;
    currency: CurrencyCode;
    reason?: string;
  }) => void;
  onClose: () => void;
}

type ModalTab = 'calc' | 'fridge' | 'saved' | 'extension';

function formatCountdown(unlockAt: number, now: number): { ready: boolean; label: string } {
  const diff = unlockAt - now;
  if (diff <= 0) return { ready: true, label: '⏰ 冷靜期已到！現在還想買嗎？' };
  const hours = Math.floor(diff / 3600000);
  const mins = Math.floor((diff % 3600000) / 60000);
  if (hours >= 24) {
    const days = Math.floor(hours / 24);
    const remH = hours % 24;
    return { ready: false, label: `冷凍倒數 ${days} 天 ${remH} 小時` };
  }
  return { ready: false, label: `冷凍倒數 ${hours} 小時 ${mins} 分` };
}

export const WorkTimeInhibitorModal: React.FC<WorkTimeInhibitorModalProps> = ({
  wage,
  frozenItems,
  savedItems,
  defaultCurrency,
  onUpdateWage,
  onAddFrozen,
  onRemoveFrozen,
  onSkipAndSave,
  onRemoveSaved,
  onSendToCourt,
  onClose,
}) => {
  const [tab, setTab] = useState<ModalTab>('calc');
  const [nowTick, setNowTick] = useState(() => Date.now());

  // Salary editor state
  const [wageMode, setWageMode] = useState<WageMode>(wage.mode);
  const [wageAmount, setWageAmount] = useState(String(wage.amount));
  const [wageCurrency, setWageCurrency] = useState<CurrencyCode>(wage.currency);
  const [hoursPerDay, setHoursPerDay] = useState(String(wage.hoursPerDay));
  const [daysPerMonth, setDaysPerMonth] = useState(String(wage.daysPerMonth));
  const [editingWage, setEditingWage] = useState(!wage.configured);

  // Item calculator state
  const [itemTitle, setItemTitle] = useState('');
  const [itemPrice, setItemPrice] = useState('3990');
  const [itemCurrency, setItemCurrency] = useState<CurrencyCode>(defaultCurrency);
  const [waitHours, setWaitHours] = useState(72);
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const [compoundYears, setCompoundYears] = useState<5 | 10 | 20>(10);
  const [compoundRate, setCompoundRate] = useState<0.03 | 0.07>(0.07);

  useEffect(() => {
    const id = window.setInterval(() => setNowTick(Date.now()), 30000);
    return () => window.clearInterval(id);
  }, []);

  const activeWage: WageProfile = useMemo(() => {
    const amt = Math.max(1, Number(wageAmount) || wage.amount || 190);
    const hpd = Math.max(1, Math.min(16, Number(hoursPerDay) || 8));
    const dpm = Math.max(1, Math.min(31, Number(daysPerMonth) || 22));
    return {
      mode: wageMode,
      amount: amt,
      currency: wageCurrency,
      hoursPerDay: hpd,
      daysPerMonth: dpm,
      configured: true,
    };
  }, [wageMode, wageAmount, wageCurrency, hoursPerDay, daysPerMonth, wage.amount]);

  const numericPrice = Number(itemPrice);
  const validPrice = Number.isFinite(numericPrice) && numericPrice > 0 && numericPrice <= 100000000;
  const priceTwd = validPrice ? toTwd(numericPrice, itemCurrency) : 0;

  const cost = useMemo(
    () => (validPrice ? computeWorkCost(priceTwd, activeWage) : null),
    [validPrice, priceTwd, activeWage]
  );

  const readyFridgeCount = useMemo(
    () => frozenItems.filter((item) => item.unlockAt <= nowTick).length,
    [frozenItems, nowTick]
  );

  const savedTotals = useMemo(() => {
    let twd = 0;
    let mins = 0;
    for (const s of savedItems) {
      twd += s.priceTwd;
      mins += s.workMinutes;
    }
    return {
      twd: Math.round(twd),
      duration: formatWorkDuration(mins, activeWage.hoursPerDay),
      hasAny: savedItems.length > 0,
    };
  }, [savedItems, activeWage.hoursPerDay]);

  const flashMsg = (msg: string) => {
    setActionMsg(msg);
    window.setTimeout(() => setActionMsg((curr) => (curr === msg ? null : curr)), 2600);
  };

  const handleSaveWage = () => {
    onUpdateWage(activeWage);
    setEditingWage(false);
    trackEvent('worktime_save_wage', { mode: activeWage.mode, currency: activeWage.currency });
    flashMsg('✅ 個人薪資已存於本機，全站案件將自動換算成你的生命工時！');
  };

  const handleModePreset = (nextMode: WageMode) => {
    setWageMode(nextMode);
    if (nextMode === 'hourly') setWageAmount('240');
    else if (nextMode === 'daily') setWageAmount('1900');
    else setWageAmount('42000');
  };

  const handleSkipNow = () => {
    if (!validPrice || !cost) return;
    if (!wage.configured) onUpdateWage(activeWage);
    const title = itemTitle.trim() || `忍住沒買的 ${formatMoney(numericPrice, itemCurrency)} 商品`;
    onSkipAndSave({
      id: `save_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      title,
      price: numericPrice,
      currency: itemCurrency,
      priceTwd,
      workMinutes: cost.totalMinutes,
      savedAt: Date.now(),
    });
    playTempleChime(false);
    trackEvent('worktime_skip_and_save', {
      price_twd: Math.round(priceTwd),
      work_minutes: cost.totalMinutes,
    });
    setItemTitle('');
    flashMsg(`🛡️ 太強了！直接救回 ${cost.fullLabel} 生命＋${formatMoney(numericPrice, itemCurrency)}！`);
  };

  const handleFreezeNow = () => {
    if (!validPrice || !cost) return;
    if (!wage.configured) onUpdateWage(activeWage);
    const now = Date.now();
    const title = itemTitle.trim() || `猶豫中的 ${formatMoney(numericPrice, itemCurrency)} 商品`;
    onAddFrozen({
      id: `frz_${now}_${Math.random().toString(36).slice(2, 6)}`,
      title,
      price: numericPrice,
      currency: itemCurrency,
      priceTwd,
      workMinutes: cost.totalMinutes,
      createdAt: now,
      unlockAt: now + waitHours * 3600 * 1000,
      waitHours,
    });
    playGavelStamp();
    trackEvent('worktime_freeze_item', {
      wait_hours: waitHours,
      price_twd: Math.round(priceTwd),
    });
    setItemTitle('');
    flashMsg(`🧊 已送進冷凍庫 ${waitHours} 小時！時間到再看你還想不想買。`);
  };

  const handleEscalateToCourt = () => {
    if (!validPrice || !cost) return;
    if (!wage.configured) onUpdateWage(activeWage);
    onClose();
    onSendToCourt({
      title: itemTitle.trim(),
      price: numericPrice,
      currency: itemCurrency,
      reason: `換算成我的真實薪水要賣命上班 ${cost.fullLabel}（佔本月工時 ${cost.pctOfMonth}%），好猶豫拜託判官把我打醒或推坑！`,
    });
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-[#18181B]/75 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[500px] max-h-[92dvh] bg-[#FFFBF2] border-t-2 sm:border-2 border-[#18181B] rounded-t-3xl sm:rounded-3xl shadow-[0_-4px_0_#18181B] sm:shadow-[5px_5px_0_#18181B] flex flex-col overflow-hidden pb-safe"
      >
        {/* Header */}
        <div className="px-4 py-3.5 bg-[#00A878] text-white border-b-2 border-[#18181B] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-8 h-8 rounded-xl bg-[#FFD43B] border-2 border-[#18181B] text-[#18181B] flex items-center justify-center shrink-0">
              <PauseCircle className="w-4.5 h-4.5" />
            </span>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-black tracking-tight truncate">
                衝動購物抑制器 · 生命工時機
              </h2>
              <p className="text-[10px] font-bold text-[#E6FAF3] truncate">
                把價格換算成你的上班工時，下單前先暫停三秒
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="關閉衝動購物抑制器"
            className="w-8 h-8 rounded-full bg-white border-2 border-[#18181B] text-[#18181B] flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 4-Tab Switcher */}
        <div className="grid grid-cols-4 gap-1.5 p-3 pb-2 shrink-0 bg-[#FFFBF2] border-b border-[#EFE6D2]">
          {[
            { id: 'calc' as const, label: '工時換算', icon: Clock, badge: 0 },
            {
              id: 'fridge' as const,
              label: '冷凍庫',
              icon: Snowflake,
              badge: frozenItems.length,
              alert: readyFridgeCount > 0,
            },
            {
              id: 'saved' as const,
              label: '救回生命',
              icon: ShieldCheck,
              badge: savedItems.length,
            },
            { id: 'extension' as const, label: 'Chrome外掛', icon: Puzzle, badge: 0 },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`relative py-2 px-1 rounded-xl border-2 text-[11px] font-black flex flex-col items-center justify-center gap-0.5 transition-all cursor-pointer ${
                  tab === t.id
                    ? 'bg-[#18181B] text-[#FFD43B] border-[#18181B] shadow-[2px_2px_0_#00A878]'
                    : 'bg-white text-[#18181B] border-[#18181B]/25 hover:border-[#18181B]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span className="truncate">{t.label}</span>
                {t.badge > 0 && (
                  <span
                    className={`absolute -top-1.5 -right-1 min-w-[17px] h-[17px] px-1 rounded-full text-[9px] font-black border border-[#18181B] flex items-center justify-center tabular-nums ${
                      t.alert ? 'bg-[#FF4D3D] text-white' : 'bg-[#FFD43B] text-[#18181B]'
                    }`}
                  >
                    {t.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Scrollable Content */}
        <div className="overflow-y-auto overflow-x-hidden p-4 space-y-3.5">
          {actionMsg && (
            <div className="rounded-xl bg-[#18181B] text-[#FFD43B] border-2 border-[#00A878] px-3 py-2 text-xs font-black text-center">
              {actionMsg}
            </div>
          )}

          {tab === 'calc' && (
            <>
              {/* Personal Salary Card (100% local private) */}
              <div className="rounded-2xl bg-white border-2 border-[#18181B] shadow-[3px_3px_0_#18181B] p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-black text-[#18181B] flex items-center gap-1.5">
                      <span>💼 我的真實時薪設定</span>
                      <span className="px-1.5 py-0.5 rounded bg-[#E6FAF3] text-[#006B4C] text-[9px] font-black">
                        僅存本機
                      </span>
                    </div>
                    {!editingWage && (
                      <div className="text-[11px] font-bold text-[#52525B] mt-0.5 tabular-nums">
                        換算時薪約{' '}
                        <strong className="text-[#00A878]">
                          NT${Math.round(computeWorkCost(1000, activeWage).hourlyTwd).toLocaleString('zh-TW')}/時
                        </strong>
                        （{activeWage.hoursPerDay}小時/天 · {activeWage.daysPerMonth}天/月）
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditingWage((v) => !v)}
                    className="px-2.5 py-1 rounded-full bg-[#FFF8D6] border-2 border-[#18181B] text-[11px] font-black text-[#18181B] shrink-0 cursor-pointer"
                  >
                    {editingWage ? '收合' : '調整薪資'}
                  </button>
                </div>

                {editingWage && (
                  <div className="mt-3 pt-3 border-t border-dashed border-[#E5DAC2] space-y-2.5">
                    <div className="grid grid-cols-3 gap-1.5">
                      {[
                        { id: 'monthly' as const, label: '月薪' },
                        { id: 'daily' as const, label: '日薪' },
                        { id: 'hourly' as const, label: '時薪' },
                      ].map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => handleModePreset(m.id)}
                          className={`py-1.5 rounded-xl border-2 text-xs font-black cursor-pointer ${
                            wageMode === m.id
                              ? 'bg-[#FFD43B] border-[#18181B] text-[#18181B]'
                              : 'bg-[#FFFBF2] border-[#E5DAC2] text-[#52525B]'
                          }`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>

                    <div className="flex items-stretch gap-2 min-w-0">
                      <select
                        aria-label="薪資幣別"
                        value={wageCurrency}
                        onChange={(e) => setWageCurrency(e.target.value as CurrencyCode)}
                        className="shrink-0 w-[108px] rounded-xl bg-[#FFFBF2] border-2 border-[#18181B] px-2 py-2 text-xs font-black text-[#00A878] focus:outline-none"
                      >
                        {CURRENCY_LIST.map((c) => (
                          <option key={c.code} value={c.code}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        inputMode="numeric"
                        min="1"
                        value={wageAmount}
                        onChange={(e) => setWageAmount(e.target.value)}
                        placeholder="輸入薪資數字"
                        className="flex-1 min-w-0 w-full rounded-xl bg-[#FFFBF2] border-2 border-[#18181B] px-3 py-2 text-sm font-black text-[#18181B] tabular-nums focus:outline-none"
                      />
                    </div>

                    {wageMode !== 'hourly' && (
                      <div className="grid grid-cols-2 gap-2">
                        <div className="min-w-0">
                          <label className="block text-[10px] font-bold text-[#71717A] mb-0.5">
                            每日工時（小時）
                          </label>
                          <input
                            type="number"
                            inputMode="numeric"
                            min="1"
                            max="16"
                            value={hoursPerDay}
                            onChange={(e) => setHoursPerDay(e.target.value)}
                            className="w-full min-w-0 rounded-xl bg-[#FFFBF2] border-2 border-[#18181B] px-2.5 py-1.5 text-xs font-black tabular-nums"
                          />
                        </div>
                        {wageMode === 'monthly' && (
                          <div className="min-w-0">
                            <label className="block text-[10px] font-bold text-[#71717A] mb-0.5">
                              每月上班天數
                            </label>
                            <input
                              type="number"
                              inputMode="numeric"
                              min="1"
                              max="31"
                              value={daysPerMonth}
                              onChange={(e) => setDaysPerMonth(e.target.value)}
                              className="w-full min-w-0 rounded-xl bg-[#FFFBF2] border-2 border-[#18181B] px-2.5 py-1.5 text-xs font-black tabular-nums"
                            />
                          </div>
                        )}
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={handleSaveWage}
                      className="w-full py-2 rounded-xl bg-[#18181B] text-[#FFD43B] text-xs font-black cursor-pointer"
                    >
                      套用到全站卡片（純本機儲存，絕不上傳）
                    </button>
                  </div>
                )}
              </div>

              {/* Purchase Price -> Work Time Calculator */}
              <div className="rounded-2xl bg-white border-2 border-[#18181B] shadow-[3px_3px_0_#18181B] p-4 space-y-3">
                <div className="space-y-2">
                  <input
                    type="text"
                    maxLength={60}
                    value={itemTitle}
                    onChange={(e) => setItemTitle(e.target.value)}
                    placeholder="想買什麼？（例：AirPods Pro / 聯名球鞋 / 鍵盤）"
                    className="w-full min-w-0 rounded-xl bg-[#FFFBF2] border-2 border-[#18181B] px-3 py-2 text-sm font-bold text-[#18181B] focus:outline-none focus:border-[#00A878]"
                  />
                  <div className="flex items-stretch gap-2 min-w-0">
                    <select
                      aria-label="商品幣別"
                      value={itemCurrency}
                      onChange={(e) => setItemCurrency(e.target.value as CurrencyCode)}
                      className="shrink-0 w-[108px] rounded-xl bg-[#FFFBF2] border-2 border-[#18181B] px-2 py-2 text-xs font-black text-[#00A878] focus:outline-none"
                    >
                      {CURRENCY_LIST.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      inputMode="decimal"
                      min="1"
                      value={itemPrice}
                      onChange={(e) => setItemPrice(e.target.value)}
                      placeholder="商品價格"
                      className="flex-1 min-w-0 w-full rounded-xl bg-[#FFFBF2] border-2 border-[#18181B] px-3 py-2 text-base font-black text-[#FF4D3D] tabular-nums focus:outline-none focus:border-[#00A878]"
                    />
                  </div>
                </div>

                {cost && (
                  <div className="rounded-2xl bg-[#18181B] text-white p-4 space-y-2.5 text-center">
                    <div className="text-[11px] font-bold text-[#FFD43B]">
                      ⏳ 為了買這件東西，你要賣命上班：
                    </div>
                    <div className="text-2xl sm:text-3xl font-black text-[#FFD43B] tracking-tight tabular-nums">
                      {cost.fullLabel}
                    </div>
                    <div className="space-y-1">
                      <div className="flex justify-between text-[10px] font-bold text-white/80 tabular-nums">
                        <span>燃燒本月工作時間</span>
                        <span className="text-[#FF7A6E]">{cost.pctOfMonth}%</span>
                      </div>
                      <div className="h-2.5 w-full rounded-full bg-white/15 overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-[#FFD43B] to-[#FF4D3D] transition-all duration-300"
                          style={{ width: `${Math.min(100, Math.max(4, cost.pctOfMonth))}%` }}
                        />
                      </div>
                    </div>
                    <div className="text-[11px] font-semibold text-white/85 pt-0.5">
                      🧋 {buildPriceComparison(priceTwd)}
                    </div>
                    <p className="rounded-xl bg-white/10 px-3 py-2 text-xs font-bold text-[#FFF8D6] text-left leading-relaxed">
                      {cost.roast}
                    </p>
                  </div>
                )}

                {/* PauseBuy Decision Actions */}
                {cost && (
                  <div className="space-y-2 pt-1">
                    <button
                      type="button"
                      onClick={handleSkipNow}
                      className="w-full py-2.5 rounded-2xl bg-[#00A878] hover:bg-[#008F66] border-2 border-[#18181B] shadow-[3px_3px_0_#18181B] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none text-white text-xs font-black inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <ShieldCheck className="w-4 h-4" />
                      不值得！忍住不買，立刻救回 {cost.compactLabel} 生命
                    </button>

                    <div className="flex items-center gap-2 min-w-0">
                      <select
                        aria-label="冷靜時間"
                        value={waitHours}
                        onChange={(e) => setWaitHours(Number(e.target.value))}
                        className="shrink-0 w-[108px] rounded-xl bg-[#EFF6FF] border-2 border-[#18181B] px-2 py-2 text-xs font-black text-[#1D4ED8] focus:outline-none"
                      >
                        <option value={24}>冷凍 24h</option>
                        <option value={72}>冷凍 3 天</option>
                        <option value={168}>冷凍 7 天</option>
                      </select>
                      <button
                        type="button"
                        onClick={handleFreezeNow}
                        className="flex-1 min-w-0 py-2 px-3 rounded-xl bg-[#FFD43B] hover:bg-[#F5C423] border-2 border-[#18181B] shadow-[2px_2px_0_#18181B] text-[#18181B] text-xs font-black inline-flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer"
                      >
                        <Snowflake className="w-3.5 h-3.5 shrink-0" />
                        先放冷凍庫冷靜
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={handleEscalateToCourt}
                      className="w-full py-2 rounded-xl bg-white hover:bg-[#FFF0EE] border-2 border-[#18181B] text-[#FF4D3D] text-xs font-black inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Gavel className="w-3.5 h-3.5" />
                      還是選不出來？一鍵丟上消費法庭給網友公審！
                    </button>
                  </div>
                )}
              </div>
            </>
          )}

          {tab === 'fridge' && (
            <div className="space-y-3">
              <div className="rounded-2xl bg-[#EFF6FF] border-2 border-[#18181B] p-3 text-xs font-bold text-[#1E3A8A] leading-relaxed">
                🧊 <strong>購物冷凍庫原則</strong>：把衝動想買的東西先冰起來 24～168 小時。時間到回來如果已經滅火，按「不買賺到了」直接計入你救回的生命工時！
              </div>

              {frozenItems.length === 0 ? (
                <div className="rounded-2xl bg-white border-2 border-[#18181B] p-8 text-center">
                  <div className="text-3xl mb-2">🧊</div>
                  <p className="text-sm font-black text-[#18181B]">冷凍庫目前空空的</p>
                  <p className="text-xs text-[#71717A] mt-1">
                    回到「工時換算」把猶豫中的商品先丟進來冷靜吧！
                  </p>
                </div>
              ) : (
                frozenItems.map((item) => {
                  const status = formatCountdown(item.unlockAt, nowTick);
                  const dur = formatWorkDuration(item.workMinutes, activeWage.hoursPerDay);
                  return (
                    <div
                      key={item.id}
                      className={`rounded-2xl bg-white border-2 border-[#18181B] shadow-[3px_3px_0_#18181B] p-3.5 space-y-2.5 ${
                        status.ready ? 'ring-2 ring-[#FF4D3D]' : ''
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-black text-[#18181B] break-words">
                            {item.title}
                          </div>
                          <div className="flex items-center gap-1.5 flex-wrap mt-1">
                            <span className="px-2 py-0.5 rounded-md bg-[#FF4D3D] text-white text-xs font-black tabular-nums">
                              {formatMoney(item.price, item.currency)}
                            </span>
                            <span className="px-2 py-0.5 rounded-md bg-[#18181B] text-[#FFD43B] text-[10px] font-black tabular-nums">
                              ⏱️ {dur.full}
                            </span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onRemoveFrozen(item.id)}
                          aria-label="移除冷凍項目"
                          className="p-1.5 rounded-lg text-[#71717A] hover:text-[#FF4D3D] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div
                        className={`text-[11px] font-black ${
                          status.ready ? 'text-[#FF4D3D]' : 'text-[#2563EB]'
                        }`}
                      >
                        {status.label}
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            onSkipAndSave(
                              {
                                id: `save_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                                title: item.title,
                                price: item.price,
                                currency: item.currency,
                                priceTwd: item.priceTwd,
                                workMinutes: item.workMinutes,
                                savedAt: Date.now(),
                              },
                              item.id
                            );
                            playTempleChime(false);
                            flashMsg(`🎉 滅火成功！救回 ${dur.full} 生命！`);
                          }}
                          className="py-2 rounded-xl bg-[#00A878] border-2 border-[#18181B] text-white text-[11px] font-black cursor-pointer"
                        >
                          🛡️ 滅火了！不買賺到
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onRemoveFrozen(item.id);
                            onClose();
                            onSendToCourt({
                              title: item.title,
                              price: item.price,
                              currency: item.currency,
                              reason: `已經冷凍 ${item.waitHours} 小時還是好想買！換算要上班 ${dur.full}，請大家開庭幫我決定！`,
                            });
                          }}
                          className="py-2 rounded-xl bg-[#FFF8D6] border-2 border-[#18181B] text-[#18181B] text-[11px] font-black cursor-pointer"
                        >
                          ⚖️ 還想買，丟公審
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {tab === 'saved' && (() => {
            const basePrincipal = savedTotals.twd > 0 ? savedTotals.twd : 10000;
            const isPreviewPrincipal = savedTotals.twd <= 0;
            const projection = computeCompoundProjection(
              basePrincipal,
              compoundYears,
              compoundRate
            );
            const investGuide = getOptionalInvestGuide('worktime_saved_tab');
            const tipJar = getOptionalTipJar('worktime_saved_tab');

            return (
              <div className="space-y-3">
                <div className="rounded-2xl bg-[#18181B] text-white border-2 border-[#18181B] shadow-[4px_4px_0_#00A878] p-4 space-y-3 text-center">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-xl bg-white/10 p-3">
                      <div className="text-[10px] font-bold text-white/75">累計忍住省下</div>
                      <div className="text-xl font-black text-[#FFD43B] tabular-nums mt-0.5">
                        NT${savedTotals.twd.toLocaleString('zh-TW')}
                      </div>
                    </div>
                    <div className="rounded-xl bg-white/10 p-3">
                      <div className="text-[10px] font-bold text-white/75">累計救回生命工時</div>
                      <div className="text-xl font-black text-[#34D399] tabular-nums mt-0.5">
                        {savedTotals.hasAny ? savedTotals.duration.compact : '0 分鐘'}
                      </div>
                    </div>
                  </div>

                  {/* Mechanism 3: Interactive Saved-Money Compound Converter */}
                  <div className="rounded-xl bg-white/10 p-3 space-y-2 text-left">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="text-[11px] font-black text-[#FFD43B]">
                        📈 把省下的錢變成資產
                        {isPreviewPrincipal && (
                          <span className="ml-1 text-[10px] font-semibold text-white/70">
                            （以 NT$10,000 試算）
                          </span>
                        )}
                      </span>
                      <div className="flex items-center gap-1">
                        {([5, 10, 20] as const).map((yr) => (
                          <button
                            key={yr}
                            type="button"
                            onClick={() => setCompoundYears(yr)}
                            className={`px-2 py-0.5 rounded-full text-[10px] font-black cursor-pointer transition-colors ${
                              compoundYears === yr
                                ? 'bg-[#FFD43B] text-[#18181B]'
                                : 'bg-white/15 text-white/80 hover:bg-white/25'
                            }`}
                          >
                            {yr}年
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 flex-wrap">
                      {([
                        { rate: 0.03 as const, label: '3% 高利活存/美債' },
                        { rate: 0.07 as const, label: '7% 市值型 ETF' },
                      ]).map((opt) => (
                        <button
                          key={opt.rate}
                          type="button"
                          onClick={() => setCompoundRate(opt.rate)}
                          className={`px-2.5 py-1 rounded-full text-[10px] font-black cursor-pointer transition-colors ${
                            compoundRate === opt.rate
                              ? 'bg-[#00A878] text-white'
                              : 'bg-white/10 text-white/75 hover:bg-white/20'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>

                    <div className="flex items-baseline justify-between gap-2 flex-wrap pt-0.5 tabular-nums">
                      <div>
                        <span className="text-[11px] text-white/75">
                          {projection.years} 年後會滾成{' '}
                        </span>
                        <strong className="text-lg font-black text-[#FFD43B]">
                          NT${projection.futureValueTwd.toLocaleString('zh-TW')}
                        </strong>
                      </div>
                      <span className="text-[11px] font-black text-[#34D399]">
                        +NT${projection.profitTwd.toLocaleString('zh-TW')} 複利多賺
                      </span>
                    </div>

                    {investGuide && (
                      <div className="pt-1">
                        <a
                          href={investGuide.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() =>
                            trackMonetizeClick('worktime_saved_tab', 'invest_guide', {
                              years: compoundYears,
                              saved_twd: savedTotals.twd,
                            })
                          }
                          className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white text-[#18181B] text-[11px] font-black hover:bg-[#FFD43B] transition-colors"
                        >
                          📖 {investGuide.label} →
                        </a>
                      </div>
                    )}
                  </div>
                </div>

                {savedItems.length === 0 ? (
                  <div className="rounded-2xl bg-white border-2 border-[#18181B] p-8 text-center">
                    <div className="text-3xl mb-2">🛡️</div>
                    <p className="text-sm font-black text-[#18181B]">還沒有忍住沒買的紀錄</p>
                    <p className="text-xs text-[#71717A] mt-1">
                      下次手癢時算完生命工時按「忍住不買」，看著救回來的時數會超有成就感！
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {savedItems.map((item) => {
                      const dur = formatWorkDuration(item.workMinutes, activeWage.hoursPerDay);
                      return (
                        <div
                          key={item.id}
                          className="rounded-xl bg-white border-2 border-[#18181B] px-3 py-2.5 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-black text-[#18181B] truncate">
                              {item.title}
                            </div>
                            <div className="text-[10px] font-bold text-[#008F66] tabular-nums mt-0.5">
                              省下 {formatMoney(item.price, item.currency)} · 救回 {dur.full}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => onRemoveSaved(item.id)}
                            aria-label="刪除紀錄"
                            className="p-1.5 text-[#71717A] hover:text-[#FF4D3D] shrink-0 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Mechanism 1: Subtle, warm creator support note (organic LINE sticker reward + optional tip jar) */}
                <div className="rounded-2xl bg-[#FFF8D6] border-2 border-[#18181B]/25 p-3 space-y-2">
                  <div className="text-xs font-black text-[#18181B]">
                    🐸 少加班一點，準時下班更快樂！
                  </div>
                  <p className="text-[11px] font-medium text-[#52525B] leading-relaxed">
                    這個工具完全免費、零廣告。如果剛好幫你守住荷包，歡迎順手逛逛同作者的原創<strong>「{CREATOR_STICKER.name}」</strong>LINE 貼圖（{CREATOR_STICKER.tagline}），用不到一杯珍奶的錢帶回家最實用～
                  </p>
                  <div className="flex items-center gap-2 flex-wrap pt-0.5">
                    <a
                      href={getLineStickerStoreUrl('worktime_saved_tab')}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() =>
                        trackMonetizeClick('worktime_saved_tab', 'line_sticker_store', {
                          saved_twd: savedTotals.twd,
                        })
                      }
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#00A878] text-white border border-[#18181B] text-[11px] font-black"
                    >
                      LINE 商店看看波波 →
                    </a>
                    <a
                      href={getLineStickerPreviewUrl('worktime_saved_tab')}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() =>
                        trackMonetizeClick('worktime_saved_tab', 'line_sticker_preview')
                      }
                      className="text-[11px] font-bold text-[#52525B] underline hover:text-[#18181B]"
                    >
                      先看 16 款貼圖預覽
                    </a>
                    {tipJar && (
                      <a
                        href={tipJar.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => trackMonetizeClick('worktime_saved_tab', 'tip_jar')}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white text-[#18181B] border border-[#18181B] text-[11px] font-black"
                      >
                        🧋 {tipJar.label}
                      </a>
                    )}
                  </div>
                </div>
              </div>
            );
          })()}

          {tab === 'extension' && (
            <div className="space-y-3">
              <div className="rounded-2xl bg-white border-2 border-[#18181B] shadow-[3px_3px_0_#18181B] p-4 space-y-3">
                <div className="flex items-start gap-2.5">
                  <div className="w-10 h-10 rounded-xl bg-[#FFD43B] border-2 border-[#18181B] flex items-center justify-center shrink-0">
                    <Sparkles className="w-5 h-5 text-[#18181B]" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <h3 className="text-sm font-black text-[#18181B]">
                        消費法庭 · Chrome 衝動抑制外掛
                      </h3>
                      <span className="px-1.5 py-0.5 rounded bg-[#18181B] text-[#FFD43B] text-[9px] font-black">
                        v2.0 完整版
                      </span>
                    </div>
                    <p className="text-[11px] font-medium text-[#52525B] mt-0.5 leading-relaxed">
                      逛<strong>蝦皮、momo、PChome、博客來、Amazon</strong>時自動把價格換算成你的上班工時，附<strong>結帳 5 秒冷靜盾</strong>、<strong>冷凍庫 Chrome 到期通知</strong>與<strong>右鍵一鍵送公審</strong>！
                    </p>
                  </div>
                </div>

                {/* v2.0 Feature Pills */}
                <div className="grid grid-cols-2 gap-1.5 text-[11px] font-bold text-[#18181B]">
                  <div className="rounded-xl bg-[#FFFBF2] border border-[#E5DAC2] px-2.5 py-1.5">
                    ⏱️ 並排／取代雙模式（支援拆分標價）
                  </div>
                  <div className="rounded-xl bg-[#FFFBF2] border border-[#E5DAC2] px-2.5 py-1.5">
                    ✋ 按「去結帳」前 5 秒冷靜盾
                  </div>
                  <div className="rounded-xl bg-[#FFFBF2] border border-[#E5DAC2] px-2.5 py-1.5">
                    🧊 冷凍庫 24h/3天 Chrome 到期提醒
                  </div>
                  <div className="rounded-xl bg-[#FFFBF2] border border-[#E5DAC2] px-2.5 py-1.5">
                    🖱️ 反白文字右鍵送公審＋單站暫停
                  </div>
                </div>

                {/* Visual Mock Preview */}
                <div className="rounded-xl bg-[#FFFBF2] border-2 border-dashed border-[#18181B] p-3 space-y-1.5 text-xs">
                  <div className="text-[10px] font-black text-[#71717A]">購物網站實際顯示效果預覽：</div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-black text-[#FF4D3D] text-sm tabular-nums">NT$12,900</span>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FFD43B] border border-[#18181B] text-[#18181B] text-[11px] font-black">
                      ⏱️ 上班 6天5小時
                    </span>
                    <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-[#18181B] text-[#FFD43B] text-[10px] font-black">
                      ⚖️ 送公審
                    </span>
                  </div>
                </div>

                <a
                  href="/downloads/spend-court-pausebuy-extension.zip"
                  download="spend-court-pausebuy-extension.zip"
                  onClick={() => trackEvent('download_chrome_extension', { version: '2.0.0' })}
                  className="w-full py-3 rounded-full bg-[#00A878] hover:bg-[#008F66] border-2 border-[#18181B] shadow-[3px_3px_0_#18181B] text-white text-xs font-black inline-flex items-center justify-center gap-2"
                >
                  <Download className="w-4 h-4" />
                  下載 Chrome 外掛 v2.0（Manifest V3 · 免費）
                </a>

                <div className="rounded-xl bg-[#FFF8D6] border border-[#F5C423] p-3 text-[11px] text-[#451A03] space-y-1 leading-relaxed">
                  <div className="font-black">30 秒載入 Chrome（或直接上架 Chrome Web Store）：</div>
                  <ol className="list-decimal list-inside space-y-0.5 font-medium">
                    <li>下載並解壓縮 <code>spend-court-pausebuy-extension.zip</code></li>
                    <li>在 Chrome 網址列開啟 <code>chrome://extensions</code> 並打開右上角「開發人員模式」</li>
                    <li>點擊「載入未封裝項目」選擇解壓縮後的資料夾即完成！壓縮包已符合 Web Store 標準圖示與權限規範，可直接上傳審核。</li>
                  </ol>
                  <div className="pt-1 text-[10px] text-[#78350F]">
                    🔒 100% 純本機運算零追蹤 ·{' '}
                    <a href="/privacy" target="_blank" rel="noopener noreferrer" className="underline font-black">
                      查看隱私權政策 →
                    </a>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
