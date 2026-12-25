import React, { useMemo, useState } from 'react';
import { Scale, Send, X } from 'lucide-react';
import type { ApprovalGroup, CurrencyCode, RequestCategory } from '../types';
import {
  CATEGORY_LIST,
  CURRENCY_LIST,
  buildPriceComparison,
  generateSassyPreliminaryVerdict,
  toTwd,
} from '../utils/judgeEngine';
import { computeWorkCost, type WageProfile } from '../services/workTimeService';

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

const DURATION_OPTIONS = [
  { hours: 1, label: '1 小時（急件）' },
  { hours: 6, label: '6 小時（標準）' },
  { hours: 24, label: '24 小時（冷靜）' },
  { hours: 72, label: '72 小時（大額）' },
];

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
  const [title, setTitle] = useState(initialTitle ?? '');
  const [priceInput, setPriceInput] = useState(initialPrice ? String(initialPrice) : '');
  const [currency, setCurrency] = useState<CurrencyCode>(initialCurrency ?? defaultCurrency);
  const [category, setCategory] = useState<RequestCategory>('tiny_absurd');
  const [reason, setReason] = useState(initialReason ?? '');
  const [durationHours, setDurationHours] = useState(6);
  const [targetGroupId, setTargetGroupId] = useState(initialGroupId ?? '');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const numericPrice = Number(priceInput);
  const validPrice = Number.isFinite(numericPrice) && numericPrice > 0 && numericPrice <= 100000000;

  const livePreview = useMemo(() => {
    if (!validPrice) return null;
    const priceTwd = toTwd(numericPrice, currency);
    const comparison = buildPriceComparison(priceTwd);
    const workCost = wageProfile?.configured ? computeWorkCost(priceTwd, wageProfile) : null;
    const { aiVerdict } = generateSassyPreliminaryVerdict(
      title || '這件商品',
      priceTwd,
      reason,
      category
    );
    return { priceTwd, comparison, workCost, aiVerdict };
  }, [validPrice, numericPrice, currency, title, reason, category, wageProfile]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!title.trim()) {
      setErrorMsg('請填寫想買的商品或項目名稱。');
      return;
    }
    if (!validPrice) {
      setErrorMsg('請輸入大於 0 的有效金額。');
      return;
    }
    if (!reason.trim()) {
      setErrorMsg('請寫下購買理由，讓判官有依據可以審批！');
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
      setErrorMsg(err instanceof Error ? err.message : '送出審批單失敗，請稍後再試。');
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
            <h2 className="text-lg font-black text-[#18181B]">提交購買審批單</h2>
            <p className="text-xs font-bold text-[#451A03]">誠實寫下理由，交給理性陪審團公決</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="關閉提交表單"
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

          {/* Title */}
          <div>
            <label className="block text-xs font-black text-[#18181B] mb-1.5">
              想買什麼？
            </label>
            <input
              type="text"
              maxLength={80}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="例：深夜加點鹹酥雞 / 自動豪華貓砂盆 / 聯名機械鍵盤"
              className="w-full min-w-0 rounded-xl bg-white border-2 border-[#18181B] px-3.5 py-2.5 text-sm font-medium text-[#18181B] focus:outline-none focus:border-[#00A878]"
            />
          </div>

          {/* Price + Currency */}
          <div>
            <label className="block text-xs font-black text-[#18181B] mb-1.5">
              預計花費金額
            </label>
            <div className="flex items-stretch gap-2 min-w-0">
              <select
                aria-label="選擇幣別"
                value={currency}
                onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                className="shrink-0 w-[116px] sm:w-[130px] rounded-xl bg-white border-2 border-[#18181B] px-2.5 py-2.5 text-sm font-black text-[#00A878] focus:outline-none focus:border-[#00A878]"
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
                step="any"
                min="0.01"
                max="100000000"
                value={priceInput}
                onChange={(e) => setPriceInput(e.target.value)}
                placeholder="輸入金額"
                className="flex-1 min-w-0 w-full rounded-xl bg-white border-2 border-[#18181B] px-3.5 py-2.5 text-base font-black text-[#FF4D3D] tabular-nums focus:outline-none focus:border-[#00A878]"
              />
            </div>
          </div>

          {/* Live Price Comparison + Work Time + Sassy Preview */}
          {livePreview && (
            <div className="rounded-2xl bg-[#FFF8D6] border-2 border-[#18181B] shadow-[2px_2px_0_#18181B] p-3.5 space-y-2">
              {livePreview.workCost && (
                <div className="rounded-xl bg-[#18181B] text-[#FFD43B] px-3 py-1.5 text-xs font-black tabular-nums">
                  ⏱️ 你的生命代價：要賣命上班 {livePreview.workCost.fullLabel}（本月工時 {livePreview.workCost.pctOfMonth}%）
                </div>
              )}
              <div className="text-xs font-black text-[#18181B]">
                🧋 物價換算：{livePreview.comparison}
              </div>
              <div className="flex items-start gap-2 text-xs text-[#451A03]">
                <Scale className="w-3.5 h-3.5 text-[#B45309] shrink-0 mt-0.5" />
                <span className="min-w-0 flex-1 break-words font-medium">
                  <strong className="font-black">毒舌判官開庭預告：</strong>
                  {livePreview.aiVerdict}
                </span>
              </div>
            </div>
          )}

          {/* Category */}
          <div>
            <label className="block text-xs font-black text-[#18181B] mb-1.5">
              案件分類頻道
            </label>
            <div className="grid grid-cols-3 gap-2">
              {CATEGORY_LIST.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategory(cat.id)}
                  className={`py-2 px-1.5 rounded-xl text-xs font-black border-2 transition-colors cursor-pointer ${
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

          {/* Reason */}
          <div>
            <label className="block text-xs font-black text-[#18181B] mb-1.5">
              購買理由（越真實越好笑）
            </label>
            <textarea
              rows={3}
              maxLength={400}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="例：今天加班太累需要情緒價值，或是買回來怕自己三分鐘熱度…"
              className="w-full min-w-0 rounded-xl bg-white border-2 border-[#18181B] px-3.5 py-2.5 text-sm font-medium text-[#18181B] focus:outline-none focus:border-[#00A878] resize-none"
            />
          </div>

          {/* Duration */}
          <div>
            <label className="block text-xs font-black text-[#18181B] mb-1.5">
              審批時限
            </label>
            <div className="grid grid-cols-2 gap-2">
              {DURATION_OPTIONS.map((opt) => (
                <button
                  key={opt.hours}
                  type="button"
                  onClick={() => setDurationHours(opt.hours)}
                  className={`py-2 rounded-xl text-xs font-black border-2 transition-colors cursor-pointer ${
                    durationHours === opt.hours
                      ? 'bg-[#E6FAF3] text-[#006B4C] border-[#18181B] shadow-[2px_2px_0_#18181B]'
                      : 'bg-white text-[#52525B] border-[#E5DAC2] hover:border-[#18181B]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Publish Scope */}
          <div>
            <label className="block text-xs font-black text-[#18181B] mb-1.5">
              提交至哪個法庭？
            </label>
            <select
              value={targetGroupId}
              onChange={(e) => setTargetGroupId(e.target.value)}
              className="w-full min-w-0 rounded-xl bg-white border-2 border-[#18181B] px-3.5 py-2.5 text-sm font-bold text-[#18181B] focus:outline-none focus:border-[#00A878]"
            >
              <option value="">🏛️ 公開廣場（讓所有匿名判官審批）</option>
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  🔒 私密群組：{g.name}
                </option>
              ))}
            </select>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3.5 rounded-full bg-[#00A878] hover:bg-[#008F66] border-2 border-[#18181B] shadow-[3px_3px_0_#18181B] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none text-white text-sm font-black inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <Send className="w-4 h-4" />
            {submitting ? '正在遞交審批單…' : '遞交審批單，請判官開庭！'}
          </button>
        </form>
      </div>
    </div>
  );
};
