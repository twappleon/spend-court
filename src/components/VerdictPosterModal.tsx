import React, { useState } from 'react';
import { Check, Copy, Download, X } from 'lucide-react';
import type { ApprovalRequest } from '../types';
import {
  downloadVerdictPosterPng,
  formatMoney,
  getVerdictStatus,
} from '../utils/judgeEngine';
import { useI18n } from '../i18n';

interface VerdictPosterModalProps {
  request: ApprovalRequest;
  topRemark?: string;
  onClose: () => void;
}

export const VerdictPosterModal: React.FC<VerdictPosterModalProps> = ({
  request,
  topRemark,
  onClose,
}) => {
  const { lang, t } = useI18n();
  const [copied, setCopied] = useState(false);
  const verdict = getVerdictStatus(request, lang);

  const stampColorClass =
    verdict.type === 'approved'
      ? 'border-[#00A878] text-[#00A878] bg-[#E6FAF3]/90'
      : verdict.type === 'rejected'
      ? 'border-[#FF4D3D] text-[#FF4D3D] bg-[#FFF0EE]/90'
      : 'border-[#B45309] text-[#B45309] bg-[#FFD43B]/90';

  const handleCopyText = async () => {
    const shareText = [
      `⚖️ ${t('posterTitle')}`,
      `${t('posterItemLabel')}: ${request.title} (${formatMoney(request.price, request.currency, lang)})`,
      `${request.priceComparison}`,
      `${t('reasonTag')}: ${request.reason}`,
      `${verdict.stampText} (${t('approveShort', { pct: verdict.approvePct })} / ${t('rejectShort', { pct: 100 - verdict.approvePct })})`,
      topRemark ? `“${topRemark}”` : `${t('roastInitial')}${request.aiVerdict}`,
      `${window.location.origin}/?case=${request.id}`,
    ].join('\n');

    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 pb-safe"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[430px] max-h-[92dvh] overflow-y-auto overflow-x-hidden"
      >
        <div className="relative rounded-2xl bg-[#FFFBF2] p-5 border-2 border-[#00A878] shadow-2xl">
          <button
            type="button"
            onClick={onClose}
            aria-label={t('close')}
            className="absolute top-3.5 right-3.5 w-8 h-8 rounded-full bg-white/80 hover:bg-white text-[#52605A] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="border border-[#00A878]/35 rounded-xl p-4 relative overflow-hidden">
            <div className="text-center border-b border-[#DCDFD9] pb-3 mb-4">
              <div className="font-seal font-black text-xl text-[#00A878] tracking-wide">
                {t('posterTitle')}
              </div>
              <div className="text-[11px] text-[#7A8781] mt-1">
                {t('posterCaseNo', { id: request.id.slice(0, 8).toUpperCase() })} ｜{' '}
                {t('posterApplicant', { name: request.authorAlias })}
              </div>
            </div>

            <div
              className={`animate-stamp absolute top-16 right-3 w-24 h-24 rounded-full border-[4px] flex flex-col items-center justify-center font-seal font-black text-xs leading-tight text-center shadow-sm pointer-events-none ${stampColorClass}`}
            >
              <span className="px-1">{verdict.stampText}</span>
              <span className="text-[9px] font-sans font-bold mt-0.5 opacity-80">
                {t('brandName')}
              </span>
            </div>

            <div className="bg-white rounded-xl p-3.5 border border-[#E7DEC8] mb-3">
              <div className="text-[11px] text-[#83908B] font-semibold">{t('posterItemLabel')}</div>
              <div className="text-lg font-extrabold text-[#18181B] pr-20 mt-0.5 break-words">
                {request.title}
              </div>
              <div className="text-2xl font-black text-[#FF4D3D] tabular-nums mt-1">
                {formatMoney(request.price, request.currency, lang)}
              </div>
              <div className="text-xs text-[#606F69] mt-1 break-words">
                🧮 {request.priceComparison}
              </div>
              <div className="mt-2.5 pt-2 border-t border-[#F0F0E9] text-xs text-[#2B3732] leading-relaxed break-words">
                <span className="font-bold text-[#7A8781]">{t('reasonTag')}: </span>
                {request.reason}
              </div>
            </div>

            <div className="rounded-xl bg-[#FFF8D6] border border-[#F5C423] p-3 mb-3 text-xs text-[#451A03]">
              <span className="font-bold">⚖️ {t('roastInitial')}</span>
              {request.aiVerdict}
            </div>

            <div className="mb-3">
              <div className="flex justify-between text-xs font-bold mb-1 tabular-nums">
                <span className="text-[#00A878]">
                  {t('approveShort', { pct: verdict.approvePct })} ({request.approveCount})
                </span>
                <span className="text-[#FF4D3D]">
                  {t('rejectShort', { pct: 100 - verdict.approvePct })} ({request.rejectCount})
                </span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-[#FFD9D4] overflow-hidden">
                <div
                  className="h-full bg-[#00A878]"
                  style={{ width: `${verdict.totalVotes === 0 ? 50 : verdict.approvePct}%` }}
                />
              </div>
            </div>

            {topRemark && (
              <div className="bg-white rounded-xl p-3 border border-[#E7DEC8] text-xs text-[#27332E]">
                <div className="text-[10px] font-bold text-[#7D8A84] mb-0.5">
                  {t('writeRemarkTitle')}
                </div>
                <p className="font-semibold">“{topRemark}”</p>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2.5 mt-4">
            <button
              type="button"
              onClick={() => downloadVerdictPosterPng(request, topRemark, lang)}
              className="py-2.5 rounded-full bg-[#00A878] hover:bg-[#008F66] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              {t('posterDownloadPng')}
            </button>
            <button
              type="button"
              onClick={() => void handleCopyText()}
              className="py-2.5 rounded-full bg-white hover:bg-[#EFF6FF] border border-[#CBD6D0] text-[#00A878] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              {copied ? t('copied') : t('posterCopyText')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
