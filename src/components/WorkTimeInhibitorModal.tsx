import React, { useEffect, useMemo, useState } from 'react';
import {
  Clock,
  Download,
  ExternalLink,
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
import {
  buildPriceComparison,
  formatMoney,
  fromTwd,
  getCurrencyList,
  toTwd,
} from '../utils/judgeEngine';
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
  computeCompoundProjection,
  getChromeWebStoreUrl,
  getLineStickerPreviewUrl,
  getLineStickerStoreUrl,
  getOptionalInvestGuide,
  getOptionalTipJar,
  trackMonetizeClick,
} from '../utils/monetization';
import { useI18n } from '../i18n';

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
  const { lang, t } = useI18n();
  const [tab, setTab] = useState<ModalTab>('calc');
  const [nowTick, setNowTick] = useState(() => Date.now());

  const [wageMode, setWageMode] = useState<WageMode>(wage.mode);
  const [wageAmount, setWageAmount] = useState(String(wage.amount));
  const [wageCurrency, setWageCurrency] = useState<CurrencyCode>(wage.currency);
  const [hoursPerDay, setHoursPerDay] = useState(String(wage.hoursPerDay));
  const [daysPerMonth, setDaysPerMonth] = useState(String(wage.daysPerMonth));
  const [editingWage, setEditingWage] = useState(!wage.configured);

  const [itemTitle, setItemTitle] = useState('');
  const [itemPrice, setItemPrice] = useState(defaultCurrency === 'USD' ? '120' : defaultCurrency === 'JPY' ? '18000' : '3990');
  const [itemCurrency, setItemCurrency] = useState<CurrencyCode>(defaultCurrency);
  const [waitHours, setWaitHours] = useState(72);
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const [compoundYears, setCompoundYears] = useState<5 | 10 | 20>(10);
  const [compoundRate, setCompoundRate] = useState<0.03 | 0.07>(0.07);

  const currencyList = useMemo(() => getCurrencyList(lang), [lang]);
  const storeUrl = getChromeWebStoreUrl();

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
    () => (validPrice ? computeWorkCost(priceTwd, activeWage, lang) : null),
    [validPrice, priceTwd, activeWage, lang]
  );

  const savedTotals = useMemo(() => {
    const twd = savedItems.reduce((acc, s) => acc + s.priceTwd, 0);
    const mins = savedItems.reduce((acc, s) => acc + s.workMinutes, 0);
    return {
      twd: Math.round(twd),
      mins,
      duration: formatWorkDuration(Math.max(1, mins), activeWage.hoursPerDay, lang),
      hasAny: savedItems.length > 0,
    };
  }, [savedItems, activeWage.hoursPerDay, lang]);

  const readyFridgeCount = frozenItems.filter((f) => f.unlockAt <= nowTick).length;

  const flashMsg = (msg: string) => {
    setActionMsg(msg);
    window.setTimeout(() => setActionMsg(null), 2600);
  };

  const handleSaveWage = () => {
    onUpdateWage(activeWage);
    setEditingWage(false);
    playGavelStamp(false);
    trackEvent('worktime_save_wage', { mode: activeWage.mode, currency: activeWage.currency });
    flashMsg(`✅ ${t('save')}`);
  };

  const handleModePreset = (nextMode: WageMode) => {
    setWageMode(nextMode);
    if (wageCurrency === 'TWD') {
      if (nextMode === 'hourly') setWageAmount('240');
      else if (nextMode === 'daily') setWageAmount('1900');
      else setWageAmount('42000');
    } else if (wageCurrency === 'USD') {
      if (nextMode === 'hourly') setWageAmount('25');
      else if (nextMode === 'daily') setWageAmount('200');
      else setWageAmount('4200');
    } else if (wageCurrency === 'JPY') {
      if (nextMode === 'hourly') setWageAmount('1600');
      else if (nextMode === 'daily') setWageAmount('13000');
      else setWageAmount('280000');
    }
  };

  const handleFreezeNow = () => {
    if (!validPrice || !cost) return;
    const cleanTitle = itemTitle.trim() || `${formatMoney(numericPrice, itemCurrency, lang)}`;
    const now = Date.now();
    onAddFrozen({
      id: `frz_${now}_${Math.random().toString(36).slice(2, 6)}`,
      title: cleanTitle,
      price: numericPrice,
      currency: itemCurrency,
      priceTwd,
      workMinutes: cost.totalMinutes,
      createdAt: now,
      unlockAt: now + waitHours * 3600 * 1000,
      waitHours,
    });
    playGavelStamp(false);
    trackEvent('worktime_freeze_item', { wait_hours: waitHours, price_twd: Math.round(priceTwd) });
    flashMsg(`🧊 ${cleanTitle}`);
    setTab('fridge');
  };

  const handleSkipNow = () => {
    if (!validPrice || !cost) return;
    const cleanTitle = itemTitle.trim() || `${formatMoney(numericPrice, itemCurrency, lang)}`;
    onSkipAndSave({
      id: `save_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      title: cleanTitle,
      price: numericPrice,
      currency: itemCurrency,
      priceTwd,
      workMinutes: cost.totalMinutes,
      savedAt: Date.now(),
    });
    playTempleChime(false);
    trackEvent('worktime_skip_save', { price_twd: Math.round(priceTwd), work_minutes: cost.totalMinutes });
    flashMsg(`🎉 +${cost.compactLabel}`);
    setTab('saved');
  };

  const handleEscalateToCourt = () => {
    if (!validPrice || !cost) return;
    const cleanTitle = itemTitle.trim() || 'Impulse Item';
    onClose();
    onSendToCourt({
      title: cleanTitle,
      price: numericPrice,
      currency: itemCurrency,
      reason: `${t('workHoursLabel', { time: cost.fullLabel })} (${cost.pctOfMonth}%). ${cost.roast}`,
    });
  };

  const formatCountdown = (unlockAt: number): { ready: boolean; label: string } => {
    const diff = unlockAt - nowTick;
    if (diff <= 0) return { ready: true, label: t('wtFridgeReady') };
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(hours / 24);
    const remH = hours % 24;
    return { ready: false, label: t('wtFridgeCountdown', { d: days, h: remH }) };
  };

  const hourlyDisplay = formatMoney(
    fromTwd(computeWorkCost(1000, activeWage, lang).hourlyTwd, activeWage.currency),
    activeWage.currency,
    lang
  );

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-[#18181B]/70 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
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
              <h2 className="text-sm sm:text-base font-black tracking-tight truncate">{t('wtTitle')}</h2>
              <p className="text-[10px] font-bold text-[#E6FAF3] truncate">{t('wtSubtitle')}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('close')}
            className="w-8 h-8 rounded-full bg-white border-2 border-[#18181B] text-[#18181B] flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 4-Tab Switcher */}
        <div className="grid grid-cols-4 gap-1.5 p-3 pb-2 shrink-0 bg-[#FFFBF2] border-b border-[#EFE6D2]">
          {[
            { id: 'calc' as const, label: t('wtTabCalc'), icon: Clock, badge: 0, alert: false },
            {
              id: 'fridge' as const,
              label: t('wtTabFridge'),
              icon: Snowflake,
              badge: frozenItems.length,
              alert: readyFridgeCount > 0,
            },
            {
              id: 'saved' as const,
              label: t('wtTabSaved'),
              icon: ShieldCheck,
              badge: savedItems.length,
              alert: false,
            },
            { id: 'extension' as const, label: t('wtTabExt'), icon: Puzzle, badge: 0, alert: false },
          ].map((tb) => {
            const Icon = tb.icon;
            return (
              <button
                key={tb.id}
                type="button"
                onClick={() => setTab(tb.id)}
                className={`relative py-2 px-1 rounded-xl border-2 text-[11px] font-black flex flex-col items-center justify-center gap-0.5 transition-all cursor-pointer ${
                  tab === tb.id
                    ? 'bg-[#18181B] text-[#FFD43B] border-[#18181B] shadow-[2px_2px_0_#00A878]'
                    : 'bg-white text-[#18181B] border-[#18181B]/25 hover:border-[#18181B]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span className="truncate max-w-full">{tb.label}</span>
                {tb.badge > 0 && (
                  <span
                    className={`absolute -top-1.5 -right-1 min-w-[17px] h-[17px] px-1 rounded-full text-[9px] font-black border border-[#18181B] flex items-center justify-center tabular-nums ${
                      tb.alert ? 'bg-[#FF4D3D] text-white' : 'bg-[#FFD43B] text-[#18181B]'
                    }`}
                  >
                    {tb.badge}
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
              <div className="rounded-2xl bg-white border-2 border-[#18181B] shadow-[3px_3px_0_#18181B] p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-black text-[#18181B] truncate">
                      💼 {t('wtWageTitle')}
                    </div>
                    {!editingWage && (
                      <div className="text-[11px] font-bold text-[#52525B] mt-0.5 tabular-nums">
                        <strong className="text-[#00A878]">{hourlyDisplay}/h</strong> ({activeWage.hoursPerDay}h · {activeWage.daysPerMonth}d)
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditingWage((v) => !v)}
                    className="px-2.5 py-1 rounded-full bg-[#FFF8D6] border-2 border-[#18181B] text-[11px] font-black text-[#18181B] shrink-0 cursor-pointer"
                  >
                    {editingWage ? t('wtWageDone') : t('wtWageEdit')}
                  </button>
                </div>

                {editingWage && (
                  <div className="mt-3 pt-3 border-t border-dashed border-[#E5DAC2] space-y-2.5">
                    <div className="grid grid-cols-3 gap-1.5">
                      {[
                        { id: 'monthly' as const, label: t('wtModeMonthly') },
                        { id: 'daily' as const, label: t('wtModeDaily') },
                        { id: 'hourly' as const, label: t('wtModeHourly') },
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
                        value={wageCurrency}
                        onChange={(e) => setWageCurrency(e.target.value as CurrencyCode)}
                        className="shrink-0 w-[108px] rounded-xl bg-[#FFFBF2] border-2 border-[#18181B] px-2 py-2 text-xs font-black text-[#00A878] focus:outline-none"
                      >
                        {currencyList.map((c) => (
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
                        className="flex-1 min-w-0 w-full rounded-xl bg-[#FFFBF2] border-2 border-[#18181B] px-3 py-2 text-sm font-black text-[#18181B] tabular-nums focus:outline-none"
                      />
                    </div>

                    {wageMode !== 'hourly' && (
                      <div className="grid grid-cols-2 gap-2">
                        <div className="min-w-0">
                          <label className="block text-[10px] font-bold text-[#71717A] mb-0.5">
                            {t('wtHoursPerDay')}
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
                              {t('wtDaysPerMonth')}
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
                      {t('wtSaveWageBtn')}
                    </button>
                  </div>
                )}
              </div>

              <div className="rounded-2xl bg-white border-2 border-[#18181B] shadow-[3px_3px_0_#18181B] p-4 space-y-3">
                <div className="space-y-2">
                  <input
                    type="text"
                    maxLength={60}
                    value={itemTitle}
                    onChange={(e) => setItemTitle(e.target.value)}
                    placeholder={t('wtItemPlaceholder')}
                    className="w-full min-w-0 rounded-xl bg-[#FFFBF2] border-2 border-[#18181B] px-3 py-2 text-sm font-bold text-[#18181B] focus:outline-none focus:border-[#00A878]"
                  />
                  <div className="flex items-stretch gap-2 min-w-0">
                    <select
                      value={itemCurrency}
                      onChange={(e) => setItemCurrency(e.target.value as CurrencyCode)}
                      className="shrink-0 w-[108px] rounded-xl bg-[#FFFBF2] border-2 border-[#18181B] px-2 py-2 text-xs font-black text-[#00A878] focus:outline-none"
                    >
                      {currencyList.map((c) => (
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
                      placeholder={t('wtPricePlaceholder')}
                      className="flex-1 min-w-0 w-full rounded-xl bg-[#FFFBF2] border-2 border-[#18181B] px-3 py-2 text-base font-black text-[#FF4D3D] tabular-nums focus:outline-none focus:border-[#00A878]"
                    />
                  </div>
                </div>

                {cost && (
                  <div className="rounded-2xl bg-[#18181B] text-white p-4 space-y-2.5 text-center">
                    <div className="text-[11px] font-bold text-[#FFD43B]">{t('wtResultLead')}</div>
                    <div className="text-2xl sm:text-3xl font-black text-[#FFD43B] tracking-tight tabular-nums">
                      {cost.fullLabel}
                    </div>
                    <div className="space-y-1">
                      <div className="flex justify-between text-[10px] font-bold text-white/80 tabular-nums">
                        <span>{t('wtMonthBurn')}</span>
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
                      🧋 {buildPriceComparison(priceTwd, lang)}
                    </div>
                    <p className="rounded-xl bg-white/10 px-3 py-2 text-xs font-bold text-[#FFF8D6] text-left leading-relaxed">
                      {cost.roast}
                    </p>
                  </div>
                )}

                {cost && (
                  <div className="space-y-2 pt-1">
                    <button
                      type="button"
                      onClick={handleSkipNow}
                      className="w-full py-2.5 rounded-2xl bg-[#00A878] hover:bg-[#008F66] border-2 border-[#18181B] shadow-[3px_3px_0_#18181B] text-white text-xs font-black inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <ShieldCheck className="w-4 h-4 shrink-0" />
                      <span>{t('wtSkipSaveBtn', { time: cost.compactLabel })}</span>
                    </button>

                    <div className="flex items-center gap-2 min-w-0">
                      <select
                        value={waitHours}
                        onChange={(e) => setWaitHours(Number(e.target.value))}
                        className="shrink-0 w-[112px] rounded-xl bg-[#EFF6FF] border-2 border-[#18181B] px-2 py-2 text-xs font-black text-[#1D4ED8] focus:outline-none"
                      >
                        <option value={24}>{t('wtFreeze24h')}</option>
                        <option value={72}>{t('wtFreeze72h')}</option>
                        <option value={168}>{t('wtFreeze168h')}</option>
                      </select>
                      <button
                        type="button"
                        onClick={handleFreezeNow}
                        className="flex-1 min-w-0 py-2 px-3 rounded-xl bg-[#FFD43B] hover:bg-[#F5C423] border-2 border-[#18181B] shadow-[2px_2px_0_#18181B] text-[#18181B] text-xs font-black inline-flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer"
                      >
                        <Snowflake className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{t('wtFreezeBtn')}</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={handleEscalateToCourt}
                      className="w-full py-2 rounded-xl bg-white hover:bg-[#FFF0EE] border-2 border-[#18181B] text-[#FF4D3D] text-xs font-black inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Gavel className="w-3.5 h-3.5 shrink-0" />
                      <span>{t('wtEscalateBtn')}</span>
                    </button>
                  </div>
                )}
              </div>
            </>
          )}

          {tab === 'fridge' && (
            <div className="space-y-3">
              <div className="rounded-2xl bg-[#EFF6FF] border-2 border-[#18181B] p-3 text-xs font-bold text-[#1E3A8A] leading-relaxed">
                {t('wtFridgeTip')}
              </div>

              {frozenItems.length === 0 ? (
                <div className="rounded-2xl bg-white border-2 border-[#18181B] p-8 text-center">
                  <div className="text-3xl mb-2">🧊</div>
                  <p className="text-sm font-black text-[#18181B]">{t('wtFridgeEmptyTitle')}</p>
                  <p className="text-xs text-[#71717A] mt-1">{t('wtFridgeEmptyDesc')}</p>
                </div>
              ) : (
                frozenItems.map((item) => {
                  const status = formatCountdown(item.unlockAt);
                  const dur = formatWorkDuration(item.workMinutes, activeWage.hoursPerDay, lang);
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
                              {formatMoney(item.price, item.currency, lang)}
                            </span>
                            <span className="px-2 py-0.5 rounded-md bg-[#18181B] text-[#FFD43B] text-[10px] font-black tabular-nums">
                              ⏱️ {dur.full}
                            </span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onRemoveFrozen(item.id)}
                          aria-label={t('delete')}
                          className="p-1.5 rounded-lg text-[#71717A] hover:text-[#FF4D3D] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className={`text-[11px] font-black ${status.ready ? 'text-[#FF4D3D]' : 'text-[#2563EB]'}`}>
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
                            flashMsg(`🎉 +${dur.full}`);
                          }}
                          className="py-2 rounded-xl bg-[#00A878] border-2 border-[#18181B] text-white text-[11px] font-black cursor-pointer"
                        >
                          {t('wtFridgeResistedBtn')}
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
                              reason: `${t('workHoursLabel', { time: dur.full })}`,
                            });
                          }}
                          className="py-2 rounded-xl bg-[#FFF8D6] border-2 border-[#18181B] text-[#18181B] text-[11px] font-black cursor-pointer"
                        >
                          {t('wtFridgeCourtBtn')}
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
            const projection = computeCompoundProjection(basePrincipal, compoundYears, compoundRate);
            const investGuide = getOptionalInvestGuide('worktime_saved_tab');
            const tipJar = getOptionalTipJar('worktime_saved_tab');
            const savedMoneyDisplay = formatMoney(
              fromTwd(savedTotals.twd, defaultCurrency),
              defaultCurrency,
              lang
            );
            const futureDisplay = formatMoney(
              fromTwd(projection.futureValueTwd, defaultCurrency),
              defaultCurrency,
              lang
            );
            const profitDisplay = formatMoney(
              fromTwd(projection.profitTwd, defaultCurrency),
              defaultCurrency,
              lang
            );

            return (
              <div className="space-y-3">
                <div className="rounded-2xl bg-[#18181B] text-white border-2 border-[#18181B] shadow-[4px_4px_0_#00A878] p-4 space-y-3 text-center">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-xl bg-white/10 p-3">
                      <div className="text-[10px] font-bold text-white/75">{t('wtSavedMoneyLabel')}</div>
                      <div className="text-xl font-black text-[#FFD43B] tabular-nums mt-0.5">
                        {savedMoneyDisplay}
                      </div>
                    </div>
                    <div className="rounded-xl bg-white/10 p-3">
                      <div className="text-[10px] font-bold text-white/75">{t('wtSavedTimeLabel')}</div>
                      <div className="text-xl font-black text-[#34D399] tabular-nums mt-0.5">
                        {savedTotals.hasAny ? savedTotals.duration.compact : '0'}
                      </div>
                    </div>
                  </div>

                  <div className="rounded-xl bg-white/10 p-3 space-y-2 text-left">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="text-[11px] font-black text-[#FFD43B]">
                        {t('wtCompoundTitle')}
                        {isPreviewPrincipal && (
                          <span className="ml-1 text-[10px] font-semibold text-white/70">
                            {t('wtCompoundSampleNote')}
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
                            {t('wtCompoundYears', { y: yr })}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 flex-wrap">
                      {[
                        { rate: 0.03 as const, label: t('wtRate3') },
                        { rate: 0.07 as const, label: t('wtRate7') },
                      ].map((opt) => (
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
                          {t('wtCompoundResult', { y: projection.years })}{' '}
                        </span>
                        <strong className="text-lg font-black text-[#FFD43B]">{futureDisplay}</strong>
                      </div>
                      <span className="text-[11px] font-black text-[#34D399]">
                        {t('wtCompoundProfit', { profit: profitDisplay })}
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
                    <p className="text-sm font-black text-[#18181B]">{t('wtSavedEmptyTitle')}</p>
                    <p className="text-xs text-[#71717A] mt-1">{t('wtSavedEmptyDesc')}</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {savedItems.map((item) => {
                      const dur = formatWorkDuration(item.workMinutes, activeWage.hoursPerDay, lang);
                      return (
                        <div
                          key={item.id}
                          className="rounded-xl bg-white border-2 border-[#18181B] px-3 py-2.5 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-black text-[#18181B] truncate">{item.title}</div>
                            <div className="text-[10px] font-bold text-[#008F66] tabular-nums mt-0.5">
                              {t('wtSavedRowMeta', {
                                money: formatMoney(item.price, item.currency, lang),
                                time: dur.full,
                              })}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => onRemoveSaved(item.id)}
                            aria-label={t('delete')}
                            className="p-1.5 text-[#71717A] hover:text-[#FF4D3D] shrink-0 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="rounded-2xl bg-[#FFF8D6] border-2 border-[#18181B]/25 p-3 space-y-2">
                  <div className="text-xs font-black text-[#18181B]">{t('creatorSavedTitle')}</div>
                  <p className="text-[11px] font-medium text-[#52525B] leading-relaxed">
                    {t('creatorSavedBody')}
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
                      {t('creatorStoreBtn')}
                    </a>
                    <a
                      href={getLineStickerPreviewUrl('worktime_saved_tab')}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => trackMonetizeClick('worktime_saved_tab', 'line_sticker_preview')}
                      className="text-[11px] font-bold text-[#52525B] underline hover:text-[#18181B]"
                    >
                      {t('creatorPreviewBtn')}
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
                      <h3 className="text-sm font-black text-[#18181B]">{t('wtExtTitle')}</h3>
                      <span className="px-1.5 py-0.5 rounded bg-[#18181B] text-[#FFD43B] text-[9px] font-black">
                        v2.0
                      </span>
                    </div>
                    <p className="text-[11px] font-medium text-[#52525B] mt-0.5 leading-relaxed">
                      {t('wtExtDesc')}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-1.5 text-[11px] font-bold text-[#18181B]">
                  <div className="rounded-xl bg-[#FFFBF2] border border-[#E5DAC2] px-2.5 py-1.5">
                    {t('wtExtFeat1')}
                  </div>
                  <div className="rounded-xl bg-[#FFFBF2] border border-[#E5DAC2] px-2.5 py-1.5">
                    {t('wtExtFeat2')}
                  </div>
                  <div className="rounded-xl bg-[#FFFBF2] border border-[#E5DAC2] px-2.5 py-1.5">
                    {t('wtExtFeat3')}
                  </div>
                  <div className="rounded-xl bg-[#FFFBF2] border border-[#E5DAC2] px-2.5 py-1.5">
                    {t('wtExtFeat4')}
                  </div>
                </div>

                <div className="rounded-xl bg-[#FFFBF2] border-2 border-dashed border-[#18181B] p-3 space-y-1.5 text-xs">
                  <div className="text-[10px] font-black text-[#71717A]">{t('wtExtPreviewLabel')}</div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-black text-[#FF4D3D] text-sm tabular-nums">
                      {formatMoney(defaultCurrency === 'USD' ? 399 : 12900, defaultCurrency, lang)}
                    </span>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FFD43B] border border-[#18181B] text-[#18181B] text-[11px] font-black">
                      ⏱️ {t('wtDurationDays', { d: 6, h: 5 })}
                    </span>
                    <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-[#18181B] text-[#FFD43B] text-[10px] font-black">
                      ⚖️ {t('brandName')}
                    </span>
                  </div>
                </div>

                {storeUrl ? (
                  <a
                    href={storeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => trackEvent('click_chrome_webstore')}
                    className="w-full py-3 rounded-full bg-[#00A878] hover:bg-[#008F66] border-2 border-[#18181B] shadow-[3px_3px_0_#18181B] text-white text-xs font-black inline-flex items-center justify-center gap-2"
                  >
                    <ExternalLink className="w-4 h-4" />
                    {t('wtExtStoreBtn')}
                  </a>
                ) : (
                  <>
                    <a
                      href="/downloads/spend-court-pausebuy-extension.zip"
                      download="spend-court-pausebuy-extension.zip"
                      onClick={() => trackEvent('download_chrome_extension', { version: '2.0.0' })}
                      className="w-full py-3 rounded-full bg-[#00A878] hover:bg-[#008F66] border-2 border-[#18181B] shadow-[3px_3px_0_#18181B] text-white text-xs font-black inline-flex items-center justify-center gap-2"
                    >
                      <Download className="w-4 h-4" />
                      {t('wtExtDownloadBtn')}
                    </a>
                    <div className="rounded-xl bg-[#FFF8D6] border border-[#F5C423] p-3 text-[11px] text-[#451A03] space-y-1.5 leading-relaxed">
                      <p className="font-semibold">{t('wtExtStorePendingNote')}</p>
                      <div className="text-[10px] text-[#78350F]">
                        🔒{' '}
                        <a href="/privacy" target="_blank" rel="noopener noreferrer" className="underline font-black">
                          {t('wtExtPrivacyLink')}
                        </a>
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
