import React, { useMemo, useRef, useState } from 'react';
import { Check, RotateCcw, Scale, Sparkles, X } from 'lucide-react';
import type { ApprovalRequest, CurrencyCode, VoteDecision } from '../types';
import {
  formatMoney,
  formatRemaining,
  fromTwd,
  getCategoryMeta,
  getPresetRemarks,
} from '../utils/judgeEngine';
import { isSampleRequest } from './RequestCard';
import { useI18n } from '../i18n';

interface BlindReviewModalProps {
  requests: ApprovalRequest[];
  votedRequestIds: Set<string>;
  displayCurrency: CurrencyCode;
  onClose: () => void;
  onVote: (request: ApprovalRequest, decision: VoteDecision, comment: string) => Promise<void>;
}

export const BlindReviewModal: React.FC<BlindReviewModalProps> = ({
  requests,
  votedRequestIds,
  displayCurrency,
  onClose,
  onVote,
}) => {
  const { lang, t } = useI18n();
  const presets = getPresetRemarks(lang);

  const deck = useMemo(
    () => requests.filter((r) => r.expiresAt > Date.now() && !votedRequestIds.has(r.id)),
    [requests, votedRequestIds]
  );

  const [skippedIds, setSkippedIds] = useState<string[]>([]);
  const [selectedRemark, setSelectedRemark] = useState('');
  const [stampEffect, setStampEffect] = useState<VoteDecision | null>(null);
  const [dragX, setDragX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const startXRef = useRef<number | null>(null);

  const remainingDeck = useMemo(
    () => deck.filter((r) => !skippedIds.includes(r.id)),
    [deck, skippedIds]
  );

  const current = remainingDeck[0] ?? null;

  const triggerVerdict = async (decision: VoteDecision) => {
    if (!current || stampEffect) return;
    setStampEffect(decision);
    try {
      await onVote(current, decision, selectedRemark);
      setTimeout(() => {
        setStampEffect(null);
        setSelectedRemark('');
        setDragX(0);
      }, 420);
    } catch {
      setStampEffect(null);
      setDragX(0);
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (stampEffect) return;
    startXRef.current = e.clientX;
    setIsDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging || startXRef.current === null) return;
    setDragX(e.clientX - startXRef.current);
  };

  const handlePointerUp = () => {
    if (!isDragging) return;
    setIsDragging(false);
    startXRef.current = null;
    if (dragX > 95) {
      void triggerVerdict('approve');
    } else if (dragX < -95) {
      void triggerVerdict('reject');
    } else {
      setDragX(0);
    }
  };

  const currentCat = current ? getCategoryMeta(current.category, lang) : null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-[#18181B]/85 backdrop-blur-sm flex items-center justify-center p-4 pb-safe"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[440px] flex flex-col max-h-[94dvh]"
      >
        <div className="flex items-center justify-between text-white mb-3 px-1 shrink-0">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/15 text-xs font-bold">
              <Sparkles className="w-3.5 h-3.5 text-[#FFD43B]" />
              {t('blindTitle')}
            </span>
            <span className="text-xs text-white/75 tabular-nums">({remainingDeck.length})</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('close')}
            className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {!current ? (
          <div className="rounded-3xl bg-[#FFFBF2] p-8 text-center shadow-2xl border-2 border-[#18181B]">
            <div className="w-16 h-16 mx-auto rounded-full bg-[#E5F0EC] text-[#00A878] flex items-center justify-center text-3xl mb-4">
              ⚖️
            </div>
            <h3 className="text-xl font-extrabold text-[#18181B] mb-2">{t('blindEmptyTitle')}</h3>
            <p className="text-sm text-[#66746E] mb-6 leading-relaxed">{t('blindEmptyDesc')}</p>
            <div className="flex gap-2 justify-center flex-wrap">
              {skippedIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSkippedIds([])}
                  className="px-4 py-2.5 rounded-full bg-white border border-[#D4DBD6] text-sm font-bold text-[#00A878] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" /> {t('retry')}
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="px-6 py-2.5 rounded-full bg-[#00A878] text-white text-sm font-bold cursor-pointer"
              >
                {t('close')}
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-3 min-h-0">
            <div
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              style={{
                transform: `translateX(${dragX}px) rotate(${dragX * 0.04}deg)`,
                transition: isDragging ? 'none' : 'transform 0.25s ease',
              }}
              className="relative rounded-3xl bg-white p-5 shadow-2xl border-2 border-[#18181B] select-none touch-none overflow-y-auto overflow-x-hidden max-h-[60dvh]"
            >
              {dragX > 40 && !stampEffect && (
                <div className="absolute top-6 left-6 px-3 py-1 rounded-lg border-2 border-[#00A878] text-[#00A878] font-seal font-black text-lg -rotate-12 bg-white/90">
                  {t('stampApproved')}
                </div>
              )}
              {dragX < -40 && !stampEffect && (
                <div className="absolute top-6 right-6 px-3 py-1 rounded-lg border-2 border-[#FF4D3D] text-[#FF4D3D] font-seal font-black text-lg rotate-12 bg-white/90">
                  {t('stampRejected')}
                </div>
              )}

              {stampEffect && (
                <div className="absolute inset-0 z-20 flex items-center justify-center bg-white/65 backdrop-blur-[1px]">
                  <div
                    className={`animate-stamp w-44 h-44 rounded-full border-[6px] flex flex-col items-center justify-center font-seal font-black text-2xl text-center shadow-lg ${
                      stampEffect === 'approve'
                        ? 'border-[#00A878] text-[#00A878] bg-[#E6FAF3]/90'
                        : 'border-[#FF4D3D] text-[#FF4D3D] bg-[#FFF0EE]/90'
                    }`}
                  >
                    <span>{stampEffect === 'approve' ? t('stampApproved') : t('stampRejected')}</span>
                    <span className="text-xs font-sans font-bold mt-1 opacity-80">{t('brandName')}</span>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between text-xs text-[#7D8A84] mb-4">
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#00A878] bg-[#E6FAF3] px-2.5 py-1 rounded-full">
                  {currentCat?.emoji} {currentCat?.label}
                </span>
                <span>{formatRemaining(current.expiresAt, lang).label}</span>
              </div>

              <p className="text-xs text-[#87948F] mb-1 flex items-center gap-1.5">
                <span>{current.authorAlias}</span>
                {isSampleRequest(current) && (
                  <span className="px-1.5 py-0.5 rounded bg-[#F4F4F5] border border-[#A1A1AA] text-[#52525B] text-[10px] font-black">
                    {t('sampleBadge')}
                  </span>
                )}
              </p>
              <h2 className="text-2xl font-extrabold text-[#18181B] leading-snug mb-2">
                {current.title}
              </h2>

              <div className="flex items-baseline gap-2 mb-3">
                <span className="text-3xl font-black text-[#FF4D3D] tabular-nums">
                  {formatMoney(current.price, current.currency, lang)}
                </span>
                {displayCurrency !== current.currency && (
                  <span className="text-xs text-[#7B8782] tabular-nums">
                    ≈ {formatMoney(fromTwd(current.priceTwd, displayCurrency), displayCurrency, lang)}
                  </span>
                )}
              </div>

              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#FFF8E1] text-xs font-medium text-[#52605A] mb-4">
                <span>🧮</span>
                <span>{current.priceComparison}</span>
              </div>

              <div className="rounded-2xl bg-[#FFFDF7] border border-[#ECECE4] p-4 mb-3">
                <div className="text-[11px] font-bold text-[#88948E] mb-1">{t('reasonTag')}</div>
                <p className="text-[15px] text-[#22302B] leading-relaxed font-medium">
                  {current.reason}
                </p>
              </div>

              <div className="rounded-xl bg-[#FFF8D6] border border-[#F5C423] px-3 py-2.5 flex items-start gap-2">
                <Scale className="w-4 h-4 text-[#B45309] shrink-0 mt-0.5" />
                <p className="text-xs text-[#451A03] leading-relaxed">
                  <span className="font-bold">{t('roastInitial')}</span>
                  {current.aiVerdict}
                </p>
              </div>
            </div>

            <div className="flex gap-1.5 overflow-x-auto no-scrollbar py-0.5">
              {[...presets.reject.slice(0, 2), ...presets.approve.slice(0, 2)].map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => setSelectedRemark((prev) => (prev === chip ? '' : chip))}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium shrink-0 transition-colors cursor-pointer ${
                    selectedRemark === chip
                      ? 'bg-[#FFD43B] text-[#3B2A09] font-bold'
                      : 'bg-white/15 text-white/90 hover:bg-white/25'
                  }`}
                >
                  💬 {chip}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-3 gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => void triggerVerdict('reject')}
                className="py-3 rounded-2xl bg-[#FF4D3D] hover:bg-[#E03A2B] border-2 border-[#18181B] text-white text-xs font-black cursor-pointer"
              >
                {t('blindReject')}
              </button>
              <button
                type="button"
                onClick={() => {
                  setSkippedIds((prev) => [...prev, current.id]);
                  setSelectedRemark('');
                }}
                className="py-3 rounded-2xl bg-white/15 hover:bg-white/25 border-2 border-white/30 text-white text-xs font-black cursor-pointer"
              >
                {t('blindSkip')}
              </button>
              <button
                type="button"
                onClick={() => void triggerVerdict('approve')}
                className="py-3 rounded-2xl bg-[#00A878] hover:bg-[#008F66] border-2 border-[#18181B] text-white text-xs font-black inline-flex items-center justify-center gap-1 cursor-pointer"
              >
                <Check className="w-4 h-4" />
                {t('blindApprove')}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
