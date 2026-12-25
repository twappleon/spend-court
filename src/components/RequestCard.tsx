import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronRight,
  Eye,
  Flame,
  Gavel,
  MessageSquareText,
  Share2,
  ShieldCheck,
  Sparkles,
  XCircle,
} from 'lucide-react';
import type { ApprovalRequest, CurrencyCode, VoteDecision, VoteRecord } from '../types';
import {
  formatMoney,
  formatRemaining,
  formatRelativeTime,
  fromTwd,
  getCategoryMeta,
  getPresetRemarks,
  getVerdictStatus,
} from '../utils/judgeEngine';
import { computeWorkCost, type WageProfile } from '../services/workTimeService';
import { useI18n } from '../i18n';

interface RequestCardProps {
  request: ApprovalRequest;
  displayCurrency: CurrencyCode;
  wageProfile?: WageProfile;
  votes: VoteRecord[];
  userVote?: VoteRecord;
  isWatching: boolean;
  isOwner: boolean;
  isPrivateGroup?: boolean;
  onOpenDetail?: (request: ApprovalRequest) => void;
  onVote: (request: ApprovalRequest, decision: VoteDecision, comment: string) => Promise<void>;
  onToggleWatch?: (request: ApprovalRequest) => Promise<void>;
  onOpenPoster: (request: ApprovalRequest, topRemark?: string) => void;
  onConfirmResisted?: (request: ApprovalRequest) => Promise<void>;
  onDelete?: (request: ApprovalRequest) => Promise<void>;
}

export function isSampleRequest(req: ApprovalRequest): boolean {
  return req.id.startsWith('seed_') || req.ownerId.startsWith('seed_') || req.ownerId === 'system_seed';
}

export const RequestCard: React.FC<RequestCardProps> = ({
  request,
  displayCurrency,
  wageProfile,
  votes,
  userVote,
  isWatching,
  isPrivateGroup = false,
  onOpenDetail,
  onVote,
  onToggleWatch,
  onOpenPoster,
}) => {
  const { lang, t } = useI18n();
  const [draftDecision, setDraftDecision] = useState<VoteDecision | null>(null);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const isSample = isSampleRequest(request);
  const isPlotTwist = request.id.startsWith('seed_twist_') || request.id.endsWith('_catbox');
  const verdict = getVerdictStatus(request, lang);
  const remaining = formatRemaining(request.expiresAt, lang);
  const cat = getCategoryMeta(request.category, lang);
  const presets = getPresetRemarks(lang);

  const remarksWithText = useMemo(
    () =>
      [...votes]
        .filter((v) => v.comment.trim().length > 0)
        .sort((a, b) => a.createdAt - b.createdAt),
    [votes]
  );
  const topRemark = remarksWithText[0];

  const showConverted = displayCurrency !== request.currency;
  const convertedPrice = showConverted ? fromTwd(request.priceTwd, displayCurrency) : null;
  const avatarChar = request.authorAlias.slice(0, 1).toUpperCase() || '⚖️';

  const handleOpenDraft = (e: React.MouseEvent, decision: VoteDecision) => {
    e.stopPropagation();
    if (remaining.expired || userVote) return;
    setDraftDecision((prev) => (prev === decision ? null : decision));
    setComment('');
  };

  const handleConfirmVote = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!draftDecision || submitting) return;
    setSubmitting(true);
    try {
      await onVote(request, draftDecision, comment);
      setDraftDecision(null);
      setComment('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <article
      onClick={() => onOpenDetail?.(request)}
      className={`rounded-3xl bg-white p-3.5 border-2 border-[#18181B] shadow-[4px_4px_0_#18181B] transition-all ${
        onOpenDetail ? 'cursor-pointer hover:-translate-y-[1px]' : ''
      }`}
    >
      {/* Compact Header Row */}
      <div className="flex items-center justify-between gap-2 mb-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-[#FFD43B] border-2 border-[#18181B] text-[#18181B] flex items-center justify-center font-black text-xs shrink-0 shadow-[2px_2px_0_#18181B]">
            {avatarChar}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1 flex-wrap">
              <span className="text-[13px] font-black text-[#18181B] truncate">
                {request.authorAlias}
              </span>
              {isSample && (
                <span className="px-1.5 py-0.5 rounded bg-[#F4F4F5] border border-[#A1A1AA] text-[#52525B] text-[9px] font-black">
                  {t('sampleBadge')}
                </span>
              )}
              {isPlotTwist && (
                <span className="px-1.5 py-0.5 rounded bg-[#FF4D3D] text-white text-[9px] font-black">
                  🤯 {t('twistBadge')}
                </span>
              )}
              {request.featured && !isPlotTwist && (
                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#FFD43B] border border-[#18181B] text-[#18181B] text-[9px] font-black">
                  <Sparkles className="w-2.5 h-2.5" /> {t('featuredBadge')}
                </span>
              )}
              {request.resisted && (
                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#E6FAF3] border border-[#00A878] text-[#008F66] text-[9px] font-black">
                  <ShieldCheck className="w-2.5 h-2.5" /> {t('stampRejected')}
                </span>
              )}
            </div>
            <div className="text-[10px] font-semibold text-[#71717A]">
              {formatRelativeTime(request.createdAt, lang)} · {cat.emoji} {cat.label}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0" onClick={(e) => e.stopPropagation()}>
          {!isPrivateGroup && onToggleWatch && (
            <button
              type="button"
              onClick={() => void onToggleWatch(request)}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-full border-2 border-[#18181B] text-[11px] font-black transition-all cursor-pointer ${
                isWatching
                  ? 'bg-[#2563EB] text-white shadow-[2px_2px_0_#18181B]'
                  : 'bg-[#EFF6FF] text-[#1D4ED8] hover:bg-[#DBEAFE]'
              }`}
              title={t('watchBtn')}
            >
              <Eye className="w-3 h-3" />
              <span>{isWatching ? t('watchingBtn') : t('watchBtn')}</span>
              {request.watcherCount > 0 && (
                <span className="tabular-nums">{request.watcherCount}</span>
              )}
            </button>
          )}
          <button
            type="button"
            onClick={() => onOpenPoster(request, topRemark?.comment)}
            className="p-1.5 rounded-xl bg-[#FFFBF2] border-2 border-[#18181B] text-[#18181B] hover:bg-[#FFD43B] transition-colors cursor-pointer"
            title={t('posterBtn')}
          >
            <Share2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Slim Poster Box */}
      <div className="rounded-2xl bg-[#FFFBF2] border-2 border-[#18181B] p-3 mb-2.5">
        <div className="flex items-start justify-between gap-2.5">
          <h3 className="text-[16px] font-black text-[#18181B] leading-snug break-words flex-1">
            {request.title}
          </h3>
          <div className="text-right shrink-0">
            <span className="inline-block px-2 py-0.5 rounded-lg bg-[#FF4D3D] border-2 border-[#18181B] shadow-[2px_2px_0_#18181B] text-[16px] font-black text-white tabular-nums">
              {formatMoney(request.price, request.currency, lang)}
            </span>
            {showConverted && convertedPrice !== null && (
              <div className="text-[10px] font-bold text-[#71717A] tabular-nums mt-0.5">
                ≈ {formatMoney(convertedPrice, displayCurrency, lang)}
              </div>
            )}
          </div>
        </div>

        <div className="mt-2 flex items-center gap-1.5 flex-wrap">
          <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#FFD43B]/45 border border-[#18181B]/20 text-[10px] text-[#18181B] font-bold">
            <span>🧋</span>
            <span className="line-clamp-1">{request.priceComparison}</span>
          </div>
          {wageProfile?.configured && (
            <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#18181B] text-[#FFD43B] text-[10px] font-black tabular-nums">
              <span>⏱️</span>
              <span>
                {t('workHoursLabel', {
                  time: computeWorkCost(request.priceTwd, wageProfile, lang).compactLabel,
                })}
              </span>
            </div>
          )}
        </div>

        <p className="mt-2 text-[13px] text-[#27272A] font-medium leading-relaxed line-clamp-3 break-words">
          <span className="inline-block px-1.5 py-0.2 rounded bg-[#18181B] text-[#FFD43B] text-[10px] font-black mr-1.5 align-middle">
            {t('reasonTag')}
          </span>
          {request.reason}
        </p>
      </div>

      {/* Compact Progress Bar */}
      <div className="mb-2.5">
        <div className="flex items-center justify-between text-[11px] mb-1 tabular-nums">
          <span className="font-black text-[#18181B] inline-flex items-center gap-1 flex-wrap">
            {verdict.totalVotes >= 20 && <Flame className="w-3 h-3 text-[#FF4D3D]" />}
            {t('votesSummary', { total: verdict.totalVotes })}
            {verdict.totalVotes > 0 && (
              <span className="font-bold text-[#71717A]">
                ({t('approveShort', { pct: verdict.approvePct })} /{' '}
                {t('rejectShort', { pct: 100 - verdict.approvePct })})
              </span>
            )}
          </span>
          <span className={remaining.expired ? 'text-[#FF4D3D] font-black' : 'text-[#B45309] font-bold'}>
            {remaining.label}
          </span>
        </div>
        <div className="h-2.5 w-full rounded-full bg-[#FFD9D4] border-2 border-[#18181B] overflow-hidden flex">
          <div
            className="h-full bg-[#00A878] transition-all duration-500"
            style={{ width: `${verdict.totalVotes === 0 ? 50 : verdict.approvePct}%` }}
          />
        </div>
      </div>

      {/* Vote Row */}
      <div onClick={(e) => e.stopPropagation()}>
        {userVote ? (
          <div
            className={`rounded-xl px-3 py-2 border-2 border-[#18181B] flex items-center justify-between gap-2 text-xs font-black ${
              userVote.decision === 'approve'
                ? 'bg-[#E6FAF3] text-[#006B4C]'
                : 'bg-[#FFF0EE] text-[#C81E1E]'
            }`}
          >
            <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
              {userVote.decision === 'approve' ? (
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <XCircle className="w-3.5 h-3.5 shrink-0" />
              )}
              <span className="truncate">
                {userVote.decision === 'approve' ? t('votedApproved') : t('votedRejected')}
              </span>
            </span>
            <button
              type="button"
              onClick={() => onOpenPoster(request, userVote.comment || topRemark?.comment)}
              className="underline cursor-pointer shrink-0 whitespace-nowrap"
            >
              {t('openPosterLink')}
            </button>
          </div>
        ) : remaining.expired ? (
          <div className="rounded-xl px-3 py-2 bg-[#F4F4F5] border-2 border-[#18181B] text-xs font-black flex items-center justify-between gap-2">
            <span className="truncate">{t('caseClosed', { label: verdict.stampText })}</span>
            <button
              type="button"
              onClick={() => onOpenPoster(request, topRemark?.comment)}
              className="text-[#00A878] underline cursor-pointer shrink-0"
            >
              {t('openPosterLink')}
            </button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={(e) => handleOpenDraft(e, 'approve')}
                className={`py-2 px-2 rounded-2xl border-2 border-[#18181B] text-[13px] font-black transition-all cursor-pointer flex items-center justify-center gap-1 shadow-[3px_3px_0_#18181B] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none ${
                  draftDecision === 'approve'
                    ? 'bg-[#007A57] text-[#FFD43B]'
                    : 'bg-[#00A878] text-white hover:bg-[#008F66]'
                }`}
              >
                <span className="truncate">
                  {t('approveBtn', { n: verdict.totalVotes > 0 ? request.approveCount : '' }).trim()}
                </span>
              </button>
              <button
                type="button"
                onClick={(e) => handleOpenDraft(e, 'reject')}
                className={`py-2 px-2 rounded-2xl border-2 border-[#18181B] text-[13px] font-black transition-all cursor-pointer flex items-center justify-center gap-1 shadow-[3px_3px_0_#18181B] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none ${
                  draftDecision === 'reject'
                    ? 'bg-[#D92D20] text-[#FFD43B]'
                    : 'bg-[#FF4D3D] text-white hover:bg-[#E03A2B]'
                }`}
              >
                <span className="truncate">
                  {t('rejectBtn', { n: verdict.totalVotes > 0 ? request.rejectCount : '' }).trim()}
                </span>
              </button>
            </div>

            {draftDecision && (
              <div className="mt-2.5 rounded-xl bg-[#FFFBF2] border-2 border-[#18181B] p-2.5">
                <div className="flex items-center justify-between mb-1.5 gap-2">
                  <span className="text-[11px] font-black text-[#18181B] flex items-center gap-1 min-w-0 truncate">
                    <Gavel className="w-3 h-3 text-[#00A878] shrink-0" />
                    <span className="truncate">{t('writeRemarkTitle')}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setDraftDecision(null)}
                    className="text-[10px] font-bold text-[#71717A] cursor-pointer shrink-0"
                  >
                    {t('cancel')}
                  </button>
                </div>
                <div className="flex flex-wrap gap-1 mb-2">
                  {presets[draftDecision].slice(0, 3).map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setComment(preset)}
                      className={`px-2.5 py-1 rounded-full text-[10px] font-bold border border-[#18181B] text-left leading-snug cursor-pointer ${
                        comment === preset ? 'bg-[#18181B] text-[#FFD43B]' : 'bg-white text-[#18181B]'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-1.5 min-w-0">
                  <input
                    type="text"
                    maxLength={160}
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder={t('remarkPlaceholder')}
                    className="flex-1 min-w-0 w-full rounded-xl bg-white border-2 border-[#18181B] px-2.5 py-1.5 text-xs text-[#18181B] focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={(e) => void handleConfirmVote(e)}
                    className={`px-3.5 py-1.5 rounded-xl border-2 border-[#18181B] text-xs font-black text-white shrink-0 whitespace-nowrap cursor-pointer disabled:opacity-50 ${
                      draftDecision === 'approve' ? 'bg-[#00A878]' : 'bg-[#FF4D3D]'
                    }`}
                  >
                    {submitting ? '…' : t('submitVoteBtn')}
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Slim Footer Strip */}
      <div className="mt-2.5 pt-2 border-t border-dashed border-[#E5DAC2] flex items-center justify-between gap-2 text-[11px]">
        <div className="min-w-0 flex-1 flex items-center gap-1.5 text-[#3F3F46] truncate">
          <MessageSquareText className="w-3.5 h-3.5 text-[#00A878] shrink-0" />
          {topRemark ? (
            <span className="truncate font-medium">
              <strong className="text-[#18181B]">{topRemark.voterAlias}: </strong>
              {topRemark.comment}
            </span>
          ) : (
            <span className="text-[#71717A] font-medium truncate">{t('tapForDetailHint')}</span>
          )}
        </div>
        <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-[#FFF8D6] border border-[#18181B] text-[10px] font-black text-[#18181B] shrink-0">
          🙏 {t('moonBlockBtn')}
          <ChevronRight className="w-3 h-3" />
        </span>
      </div>
    </article>
  );
};
