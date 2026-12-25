import React, { useMemo, useState } from 'react';
import { Scale, Send, X } from 'lucide-react';
import type { ApprovalGroup, CurrencyCode, RequestCategory } from '../types';
import {
  buildPriceComparison,
  generateSassyPreliminaryVerdict,
  getCategoryList,
  getCurrencyList,
  toTwd,
} from '../utils/judgeEngine';
import { computeWorkCost, type WageProfile } from '../services/workTimeService';
import { useI18n } from '../i18n';

interface CreateRequestModalProps {
  defaultCurrency: CurrencyCode;
  wageProfile?: WageProfile;
  groups: ApprovalGroup[];
  initialGroupId?: string;
  initialPrice?: number;
  initialTitle?: string;
  initialReason?: string;
  initialCurrency?: CurrencyCode;
  onClose: () => void;
  onSubmit: (data: {
    title: string;
    price: number;
    currency: CurrencyCode;
    reason: string;
    category: RequestCategory;
    durationHours: number;
    groupId?: string;
  }) => Promise<void>;
}

const DURATION_HOURS = [1, 6, 24, 72] as const;

export const CreateRequestModal: React.FC<CreateRequestModalProps> = ({
  defaultCurrency,
  wageProfile,
  groups,
  initialGroupId,
  initialPrice,
  initialTitle,
  initialReason,
  initialCurrency,
  onClose,
  onSubmit,
}) => {
  const { lang, t } = useI18n();
  const [title, setTitle] = useState(initialTitle ?? '');
  const [priceInput, setPriceInput] = useState(initialPrice ? String(initialPrice) : '');
  const [currency, setCurrency] = useState<CurrencyCode>(initialCurrency ?? defaultCurrency);
  const [category, setCategory] = useState<RequestCategory>('tiny_absurd');
  const [reason, setReason] = useState(initialReason ?? '');
  const [durationHours, setDurationHours] = useState(6);
  const [targetGroupId, setTargetGroupId] = useState(initialGroupId ?? '');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const currencyList = useMemo(() => getCurrencyList(lang), [lang]);
  const categoryList = useMemo(() => getCategoryList(lang), [lang]);

  const numericPrice = Number(priceInput);
  const validPrice = Number.isFinite(numericPrice) && numericPrice > 0 && numericPrice <= 100000000;

  const livePreview = useMemo(() => {
    if (!validPrice) return null;
    const priceTwd = toTwd(numericPrice, currency);
    const comparison = buildPriceComparison(priceTwd, lang);
    const workCost = wageProfile?.configured ? computeWorkCost(priceTwd, wageProfile, lang) : null;
    const { aiVerdict } = generateSassyPreliminaryVerdict(
      title || 'Item',
      priceTwd,
      reason,
      category,
      lang
    );
    return { priceTwd, comparison, workCost, aiVerdict };
  }, [validPrice, numericPrice, currency, title, reason, category, wageProfile, lang]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!title.trim()) {
      setErrorMsg(t('createItemPlaceholder'));
      return;
    }
    if (!validPrice) {
      setErrorMsg(t('createPricePlaceholder'));
      return;
    }
    if (!reason.trim()) {
      setErrorMsg(t('createReasonPlaceholder'));
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit({
        title: title.trim(),
        price: numericPrice,
        currency,
        reason: reason.trim(),
        category,
        durationHours,
        groupId: targetGroupId || undefined,
      });
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-[#18181B]/70 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[480px] bg-[#FFFBF2] border-t-2 sm:border-2 border-[#18181B] rounded-t-3xl sm:rounded-3xl max-h-[92dvh] flex flex-col overflow-hidden shadow-[0_-4px_0_#18181B] sm:shadow-[5px_5px_0_#18181B] pb-safe"
      >
        <div className="px-5 py-4 bg-[#FFD43B] border-b-2 border-[#18181B] flex items-center justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <h2 className="text-lg font-black text-[#18181B] truncate">{t('createTitle')}</h2>
            <p className="text-xs font-bold text-[#451A03] truncate">{t('createSubtitle')}</p>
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

        <form onSubmit={handleSubmit} className="overflow-y-auto overflow-x-hidden p-5 space-y-4">
          {errorMsg && (
            <div
              role="alert"
              className="rounded-xl bg-[#FFF0EE] border-2 border-[#18181B] px-3.5 py-2.5 text-xs font-bold text-[#D92D20]"
            >
              {errorMsg}
            </div>
          )}

          <div>
            <label className="block text-xs font-black text-[#18181B] mb-1.5">
              {t('createItemLabel')}
            </label>
            <input
              type="text"
              maxLength={80}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t('createItemPlaceholder')}
              className="w-full min-w-0 rounded-xl bg-white border-2 border-[#18181B] px-3.5 py-2.5 text-sm font-medium text-[#18181B] focus:outline-none focus:border-[#00A878]"
            />
          </div>

          <div>
            <label className="block text-xs font-black text-[#18181B] mb-1.5">
              {t('createPriceLabel')}
            </label>
            <div className="flex items-stretch gap-2 min-w-0">
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                className="shrink-0 w-[116px] sm:w-[130px] rounded-xl bg-white border-2 border-[#18181B] px-2.5 py-2.5 text-sm font-black text-[#00A878] focus:outline-none focus:border-[#00A878]"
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
                step="any"
                min="0.01"
                max="100000000"
                value={priceInput}
                onChange={(e) => setPriceInput(e.target.value)}
                placeholder={t('createPricePlaceholder')}
                className="flex-1 min-w-0 w-full rounded-xl bg-white border-2 border-[#18181B] px-3.5 py-2.5 text-base font-black text-[#FF4D3D] tabular-nums focus:outline-none focus:border-[#00A878]"
              />
            </div>
          </div>

          {livePreview && (
            <div className="rounded-2xl bg-[#FFF8D6] border-2 border-[#18181B] shadow-[2px_2px_0_#18181B] p-3.5 space-y-2">
              {livePreview.workCost && (
                <div className="rounded-xl bg-[#18181B] text-[#FFD43B] px-3 py-1.5 text-xs font-black tabular-nums">
                  ⏱️ {t('workHoursLabel', { time: livePreview.workCost.fullLabel })} ({livePreview.workCost.pctOfMonth}%)
                </div>
              )}
              <div className="text-xs font-black text-[#18181B]">🧋 {livePreview.comparison}</div>
              <div className="flex items-start gap-2 text-xs text-[#451A03]">
                <Scale className="w-3.5 h-3.5 text-[#B45309] shrink-0 mt-0.5" />
                <span className="min-w-0 flex-1 break-words font-medium">
                  <strong className="font-black">{t('roastInitial')}</strong>
                  {livePreview.aiVerdict}
                </span>
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-black text-[#18181B] mb-1.5">
              {t('createCategoryLabel')}
            </label>
            <div className="grid grid-cols-3 gap-2">
              {categoryList.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategory(cat.id)}
                  className={`py-2 px-1.5 rounded-xl text-xs font-black border-2 transition-colors cursor-pointer truncate ${
                    category === cat.id
                      ? 'bg-[#18181B] text-[#FFD43B] border-[#18181B] shadow-[2px_2px_0_#00A878]'
                      : 'bg-white text-[#18181B] border-[#18181B] hover:bg-[#FFF8D6]'
                  }`}
                >
                  {cat.emoji} {cat.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-black text-[#18181B] mb-1.5">
              {t('createReasonLabel')}
            </label>
            <textarea
              rows={3}
              maxLength={400}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={t('createReasonPlaceholder')}
              className="w-full min-w-0 rounded-xl bg-white border-2 border-[#18181B] px-3.5 py-2.5 text-sm font-medium text-[#18181B] focus:outline-none focus:border-[#00A878] resize-none"
            />
          </div>

          <div>
            <label className="block text-xs font-black text-[#18181B] mb-1.5">
              {t('createDurationLabel')}
            </label>
            <div className="grid grid-cols-4 gap-2">
              {DURATION_HOURS.map((hrs) => (
                <button
                  key={hrs}
                  type="button"
                  onClick={() => setDurationHours(hrs)}
                  className={`py-2 rounded-xl text-xs font-black border-2 transition-colors cursor-pointer tabular-nums ${
                    durationHours === hrs
                      ? 'bg-[#00A878] text-white border-[#18181B]'
                      : 'bg-white text-[#18181B] border-[#18181B]/30 hover:border-[#18181B]'
                  }`}
                >
                  {hrs}h
                </button>
              ))}
            </div>
          </div>

          {groups.length > 0 && (
            <div>
              <select
                value={targetGroupId}
                onChange={(e) => setTargetGroupId(e.target.value)}
                className="w-full min-w-0 rounded-xl bg-white border-2 border-[#18181B] px-3 py-2 text-xs font-black text-[#18181B] focus:outline-none"
              >
                <option value="">🌐 {t('createTargetPublic')}</option>
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    🔒 {g.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3.5 rounded-2xl bg-[#00A878] hover:bg-[#008F66] border-2 border-[#18181B] shadow-[4px_4px_0_#18181B] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none text-white text-sm font-black inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <Send className="w-4 h-4" />
            {submitting ? t('createSubmittingBtn') : t('createSubmitBtn')}
          </button>
        </form>
      </div>
    </div>
  );
};
