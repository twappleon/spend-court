import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Eye,
  Flame,
  Gavel,
  Link2,
  MessageSquareText,
  RefreshCw,
  Scale,
  Share2,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import type { ApprovalRequest, CurrencyCode, VoteDecision, VoteRecord } from '../types';
import {
  formatMoney,
  formatRemaining,
  formatRelativeTime,
  fromTwd,
  getCategoryMeta,
  getExtraRoasts,
  getPresetRemarks,
  getVerdictStatus,
} from '../utils/judgeEngine';
import { isSampleRequest } from './RequestCard';
import { MoonBlockModal } from './MoonBlockModal';
import { computeWorkCost, type WageProfile } from '../services/workTimeService';
import {
  buildPriceCompareLinks,
  cleanProductSearchQuery,
  computeTenYearCompound,
  getSisterSiteUrl,
  hasActiveAffiliatePrefix,
  trackMonetizeClick,
  trackPriceCompareClick,
} from '../utils/monetization';
import { useI18n } from '../i18n';

interface RequestDetailModalProps {
  request: ApprovalRequest;
  displayCurrency: CurrencyCode;
  wageProfile?: WageProfile;
  votes: VoteRecord[];
  userVote?: VoteRecord;
  isWatching: boolean;
  isOwner: boolean;
  isPrivateGroup?: boolean;
  onClose: () => void;
  onOpenWorkTime?: () => void;
  onVote: (request: ApprovalRequest, decision: VoteDecision, comment: string) => Promise<void>;
  onToggleWatch?: (request: ApprovalRequest) => Promise<void>;
  onOpenPoster: (request: ApprovalRequest, topRemark?: string) => void;
  onConfirmResisted?: (request: ApprovalRequest) => Promise<void>;
  onDelete?: (request: ApprovalRequest) => Promise<void>;
  onEnsureAllRemarks?: (requestId: string) => void;
}

export const RequestDetailModal: React.FC<RequestDetailModalProps> = ({
  request,
  displayCurrency,
  wageProfile,
  votes,
  userVote,
  isWatching,
  isOwner,
  isPrivateGroup = false,
  onClose,
  onOpenWorkTime,
  onVote,
  onToggleWatch,
  onOpenPoster,
  onConfirmResisted,
  onDelete,
  onEnsureAllRemarks,
}) => {
  const { lang, dict, t } = useI18n();
  const [draftDecision, setDraftDecision] = useState<VoteDecision | null>(null);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [roastIndex, setRoastIndex] = useState(0);
  const [showMoonModal, setShowMoonModal] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [myReactions, setMyReactions] = useState<Record<string, boolean>>({});
  const [likedRemarkIds, setLikedRemarkIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    onEnsureAllRemarks?.(request.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [request.id]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !showMoonModal) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, showMoonModal]);

  const isSample = isSampleRequest(request);
  const isPlotTwist = request.id.startsWith('seed_twist_') || request.id.endsWith('_catbox');
  const verdict = getVerdictStatus(request, lang);
  const remaining = formatRemaining(request.expiresAt, lang);
  const cat = getCategoryMeta(request.category, lang);
  const presets = getPresetRemarks(lang);
  const extraRoasts = useMemo(() => getExtraRoasts(request, lang), [request, lang]);
  const activeRoast = extraRoasts[roastIndex % extraRoasts.length] ?? request.aiVerdict;

  const reactionItems = useMemo(
    () => [
      { id: 'lol', emoji: '🤣', label: dict.reactions.lol },
      { id: 'real', emoji: '😱', label: dict.reactions.real },
      { id: 'calm', emoji: '✋', label: dict.reactions.calm },
      { id: 'fire', emoji: '🔥', label: dict.reactions.fire },
    ],
    [dict]
  );

  const baseReactions = useMemo(() => {
    let seed = 0;
    for (let i = 0; i < request.id.length; i++) {
      seed = (seed * 31 + request.id.charCodeAt(i)) % 97;
    }
    const factor = Math.max(1, Math.floor(verdict.totalVotes / 4));
    return {
      lol: (seed % 7) + factor,
      real: ((seed * 3) % 6) + Math.floor(factor * 0.7),
      calm: Math.max(0, Math.floor(request.rejectCount * 0.4)),
      fire: Math.max(0, Math.floor(request.approveCount * 0.4)),
    } as Record<string, number>;
  }, [request.id, request.approveCount, request.rejectCount, verdict.totalVotes]);

  const remarksWithText = useMemo(
    () =>
      [...votes]
        .filter((v) => v.comment.trim().length > 0)
        .sort((a, b) => a.createdAt - b.createdAt),
    [votes]
  );

  const showConverted = displayCurrency !== request.currency;
  const convertedPrice = showConverted ? fromTwd(request.priceTwd, displayCurrency) : null;
  const avatarChar = request.authorAlias.slice(0, 1).toUpperCase() || '⚖️';

  const handleConfirmVote = async () => {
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

  const handleCopyCaseLink = async () => {
    const shareUrl = `${window.location.origin}/?case=${request.id}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // ignore
    }
  };

  const compound10yTwd = computeTenYearCompound(request.priceTwd);
  const compoundDisplay = formatMoney(fromTwd(compound10yTwd, displayCurrency), displayCurrency, lang);

  return (
    <>
      <div
        onClick={onClose}
        className="fixed inset-0 z-40 bg-[#18181B]/70 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-[540px] max-h-[92dvh] bg-[#FFFBF2] border-t-2 sm:border-2 border-[#18181B] rounded-t-3xl sm:rounded-3xl shadow-[0_-4px_0_#18181B] sm:shadow-[5px_5px_0_#18181B] flex flex-col overflow-hidden pb-safe"
        >
          {/* Sticky Detail Header */}
          <div className="px-4 py-3.5 bg-[#FFD43B] border-b-2 border-[#18181B] flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <span className="px-2 py-0.5 rounded-lg bg-[#18181B] text-[#FFD43B] text-[10px] font-black shrink-0">
                {t('detailModalTitle')}
              </span>
              <h2 className="text-sm font-black text-[#18181B] truncate">{request.title}</h2>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {!isPrivateGroup && (
                <button
                  type="button"
                  onClick={() => void handleCopyCaseLink()}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border-2 border-[#18181B] text-[11px] font-black text-[#18181B] hover:bg-[#E6FAF3] cursor-pointer whitespace-nowrap"
                >
                  {copiedLink ? <Check className="w-3.5 h-3.5 text-[#00A878]" /> : <Link2 className="w-3.5 h-3.5" />}
                  <span>{copiedLink ? t('copiedLink') : t('copyCaseLink')}</span>
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label={t('close')}
                className="w-8 h-8 rounded-full bg-white border-2 border-[#18181B] text-[#18181B] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Scrollable Detail Content */}
          <div className="overflow-y-auto overflow-x-hidden p-4 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-10 h-10 rounded-2xl bg-[#FFD43B] border-2 border-[#18181B] text-[#18181B] flex items-center justify-center font-black text-sm shrink-0 shadow-[2px_2px_0_#18181B]">
                  {avatarChar}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-sm font-black text-[#18181B] truncate">
                      {request.authorAlias}
                    </span>
                    {isSample && (
                      <span className="px-1.5 py-0.5 rounded-md bg-[#F4F4F5] border border-[#A1A1AA] text-[#52525B] text-[10px] font-black">
                        {t('sampleBadge')}
                      </span>
                    )}
                    {isPlotTwist && (
                      <span className="px-1.5 py-0.5 rounded-md bg-[#FF4D3D] text-white text-[10px] font-black">
                        🤯 {t('twistBadge')}
                      </span>
                    )}
                    {request.featured && !isPlotTwist && (
                      <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-[#FFD43B] border border-[#18181B] text-[#18181B] text-[10px] font-black">
                        <Sparkles className="w-2.5 h-2.5" /> {t('featuredBadge')}
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] font-semibold text-[#71717A] mt-0.5">
                    {formatRelativeTime(request.createdAt, lang)} · {cat.emoji} {cat.label}
                  </div>
                </div>
              </div>

              {!isPrivateGroup && onToggleWatch && (
                <button
                  type="button"
                  onClick={() => void onToggleWatch(request)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border-2 border-[#18181B] text-xs font-black cursor-pointer shrink-0 ${
                    isWatching
                      ? 'bg-[#2563EB] text-white shadow-[2px_2px_0_#18181B]'
                      : 'bg-[#EFF6FF] text-[#1D4ED8]'
                  }`}
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>{isWatching ? t('watchingBtn') : t('watchBtn')}</span>
                  {request.watcherCount > 0 && (
                    <span className="tabular-nums">{request.watcherCount}</span>
                  )}
                </button>
              )}
            </div>

            {/* Full Item Poster Card */}
            <div className="rounded-2xl bg-white border-2 border-[#18181B] shadow-[3px_3px_0_#18181B] p-4 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <h3 className="text-xl font-black text-[#18181B] leading-snug break-words">
                    {request.title}
                  </h3>
                  <div className="mt-2 flex items-center gap-2 flex-wrap">
                    <span className="inline-block px-3 py-0.5 rounded-xl bg-[#FF4D3D] border-2 border-[#18181B] shadow-[2px_2px_0_#18181B] text-2xl font-black text-white tabular-nums">
                      {formatMoney(request.price, request.currency, lang)}
                    </span>
                    {showConverted && convertedPrice !== null && (
                      <span className="text-xs font-bold text-[#71717A] tabular-nums">
                        ≈ {formatMoney(convertedPrice, displayCurrency, lang)}
                      </span>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onOpenPoster(request, remarksWithText[0]?.comment)}
                  className="px-2.5 py-2 rounded-xl bg-[#FFFBF2] border-2 border-[#18181B] shadow-[2px_2px_0_#18181B] text-[#18181B] hover:bg-[#FFD43B] text-[11px] font-black inline-flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  {t('posterBtn')}
                </button>
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#FFD43B]/45 border border-[#18181B]/25 text-xs text-[#18181B] font-bold">
                  <span>🧋</span>
                  <span>{request.priceComparison}</span>
                </div>
                {wageProfile?.configured ? (
                  <button
                    type="button"
                    onClick={() => onOpenWorkTime?.()}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#18181B] text-[#FFD43B] text-xs font-black tabular-nums cursor-pointer"
                  >
                    <span>⏱️</span>
                    <span>
                      {t('workHoursLabel', {
                        time: computeWorkCost(request.priceTwd, wageProfile, lang).fullLabel,
                      })}
                    </span>
                  </button>
                ) : onOpenWorkTime ? (
                  <button
                    type="button"
                    onClick={onOpenWorkTime}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#E6FAF3] border border-[#18181B] text-[#006B4C] text-xs font-black cursor-pointer hover:bg-[#FFD43B] hover:text-[#18181B]"
                  >
                    <span>⏱️</span>
                    <span>{t('calcWorkHoursCta')}</span>
                  </button>
                ) : null}
              </div>

              <div className="pt-2.5 border-t-2 border-dashed border-[#E5DAC2] flex items-start gap-2 text-sm leading-relaxed min-w-0">
                <span className="px-1.5 py-0.5 rounded bg-[#18181B] text-[#FFD43B] text-[10px] font-black shrink-0 mt-1">
                  {t('reasonTag')}
                </span>
                <p className="min-w-0 flex-1 text-[#18181B] font-medium break-words">{request.reason}</p>
              </div>

              {/* Interactive Sassy Roast Box */}
              <div className="rounded-xl bg-[#FFF8D6] border-2 border-[#18181B] px-3 py-2.5 flex items-start justify-between gap-2">
                <div className="flex items-start gap-2 min-w-0 flex-1">
                  <Scale className="w-4 h-4 text-[#B45309] shrink-0 mt-0.5" />
                  <p className="min-w-0 flex-1 text-xs text-[#18181B] leading-relaxed font-medium break-words">
                    <span className="font-black text-[#B45309]">
                      {roastIndex === 0 ? t('roastInitial') : t('roastExtra', { n: roastIndex })}
                    </span>
                    {activeRoast}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setRoastIndex((i) => i + 1)}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white hover:bg-[#FFD43B] text-[10px] font-black text-[#18181B] border-2 border-[#18181B] shrink-0 whitespace-nowrap cursor-pointer"
                >
                  <RefreshCw className="w-2.5 h-2.5" />
                  {t('roastMoreBtn')}
                </button>
              </div>
            </div>

            {/* Interactive Playground */}
            <div className="rounded-2xl bg-white border-2 border-[#18181B] p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-1.5 flex-wrap">
                  {reactionItems.map((item) => {
                    const active = myReactions[item.id];
                    const count = baseReactions[item.id] + (active ? 1 : 0);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() =>
                          setMyReactions((prev) => ({ ...prev, [item.id]: !prev[item.id] }))
                        }
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border-2 transition-all active:scale-95 cursor-pointer ${
                          active
                            ? 'bg-[#FFD43B] border-[#18181B] text-[#18181B] shadow-[2px_2px_0_#18181B]'
                            : 'bg-[#FFFBF2] border-[#E5DAC2] text-[#3F3F46] hover:border-[#18181B]'
                        }`}
                      >
                        <span>{item.emoji}</span>
                        <span>{item.label}</span>
                        {count > 0 && <span className="tabular-nums opacity-85">{count}</span>}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => setShowMoonModal(true)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-black border-2 border-[#18181B] bg-[#FFF0EE] text-[#D62828] shadow-[2px_2px_0_#18181B] hover:bg-[#FFD43B] hover:text-[#18181B] shrink-0 whitespace-nowrap cursor-pointer"
                >
                  <span>🙏</span>
                  <span>{t('moonBlockBtn')}</span>
                </button>
              </div>
            </div>

            {/* Vote Progress & Actions */}
            <div className="rounded-2xl bg-white border-2 border-[#18181B] p-3.5 space-y-3">
              <div>
                <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-[#71717A] mb-1">
                  <span className="inline-flex items-center gap-1 min-w-0 truncate">
                    {verdict.totalVotes >= 20 && <Flame className="w-3.5 h-3.5 text-[#FF4D3D] shrink-0" />}
                    {isSample ? t('sampleTrialLabel') : t('multiJudgeNote', { hours: request.durationHours })}
                  </span>
                  <span className={`shrink-0 ${remaining.expired ? 'text-[#FF4D3D] font-black' : 'text-[#B45309] font-bold'}`}>
                    {remaining.label}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 text-xs mb-1.5 tabular-nums">
                  <span className="font-black text-[#18181B] min-w-0">
                    {t('votesSummary', { total: verdict.totalVotes })}
                    {verdict.totalVotes > 0 && (
                      <span className="ml-1 text-[11px] font-bold text-[#71717A]">
                        ({t('approveShort', { pct: verdict.approvePct })} /{' '}
                        {t('rejectShort', { pct: 100 - verdict.approvePct })})
                      </span>
                    )}
                  </span>
                  <span className="text-[11px] font-black px-2 py-0.5 rounded-md border border-[#18181B] bg-[#FFFBF2] shrink-0 whitespace-nowrap">
                    {verdict.stampText}
                  </span>
                </div>

                <div className="h-3 w-full rounded-full bg-[#FFD9D4] border-2 border-[#18181B] overflow-hidden flex">
                  <div
                    className="h-full bg-[#00A878] transition-all duration-500"
                    style={{ width: `${verdict.totalVotes === 0 ? 50 : verdict.approvePct}%` }}
                  />
                </div>
              </div>

              {userVote ? (
                <div
                  className={`rounded-xl px-3.5 py-2.5 border-2 border-[#18181B] flex items-center justify-between gap-2 text-xs font-black ${
                    userVote.decision === 'approve'
                      ? 'bg-[#E6FAF3] text-[#006B4C]'
                      : 'bg-[#FFF0EE] text-[#C81E1E]'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5 min-w-0">
                    {userVote.decision === 'approve' ? (
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                    ) : (
                      <XCircle className="w-4 h-4 shrink-0" />
                    )}
                    <span className="truncate">
                      {userVote.decision === 'approve' ? t('votedApproved') : t('votedRejected')}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => onOpenPoster(request, userVote.comment || remarksWithText[0]?.comment)}
                    className="underline cursor-pointer shrink-0 whitespace-nowrap"
                  >
                    {t('openPosterLink')}
                  </button>
                </div>
              ) : remaining.expired ? (
                <div className="rounded-xl px-3.5 py-2.5 bg-[#F4F4F5] border-2 border-[#18181B] text-xs font-black flex items-center justify-between gap-2">
                  <span className="truncate">{t('caseClosed', { label: verdict.label })}</span>
                  <button
                    type="button"
                    onClick={() => onOpenPoster(request, remarksWithText[0]?.comment)}
                    className="text-[#00A878] underline cursor-pointer shrink-0 whitespace-nowrap"
                  >
                    {t('openPosterLink')}
                  </button>
                </div>
              ) : (
                <div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setDraftDecision((d) => (d === 'approve' ? null : 'approve'))}
                      className={`py-2.5 px-2 rounded-2xl border-2 border-[#18181B] shadow-[3px_3px_0_#18181B] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none text-sm font-black cursor-pointer ${
                        draftDecision === 'approve'
                          ? 'bg-[#007A57] text-[#FFD43B]'
                          : 'bg-[#00A878] hover:bg-[#008F66] text-white'
                      }`}
                    >
                      {t('approveBtn', { n: request.approveCount })}
                    </button>
                    <button
                      type="button"
                      onClick={() => setDraftDecision((d) => (d === 'reject' ? null : 'reject'))}
                      className={`py-2.5 px-2 rounded-2xl border-2 border-[#18181B] shadow-[3px_3px_0_#18181B] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none text-sm font-black cursor-pointer ${
                        draftDecision === 'reject'
                          ? 'bg-[#D92D20] text-[#FFD43B]'
                          : 'bg-[#FF4D3D] hover:bg-[#E03A2B] text-white'
                      }`}
                    >
                      {t('rejectBtn', { n: request.rejectCount })}
                    </button>
                  </div>

                  {draftDecision && (
                    <div className="mt-3 rounded-xl bg-[#FFFBF2] border-2 border-[#18181B] p-3 overflow-hidden">
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="text-xs font-black text-[#18181B] flex items-center gap-1 min-w-0">
                          <Gavel className="w-3.5 h-3.5 text-[#00A878] shrink-0" />
                          <span className="truncate">{t('writeRemarkTitle')}</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => setDraftDecision(null)}
                          className="text-[11px] font-bold text-[#71717A] shrink-0 cursor-pointer"
                        >
                          {t('cancel')}
                        </button>
                      </div>
                      <div className="flex flex-wrap gap-1.5 mb-2.5">
                        {presets[draftDecision].map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => setComment(preset)}
                            className={`px-2.5 py-1 rounded-full text-[11px] font-bold border-2 text-left leading-snug cursor-pointer ${
                              comment === preset
                                ? 'bg-[#18181B] text-[#FFD43B] border-[#18181B]'
                                : 'bg-white text-[#18181B] border-[#E5DAC2]'
                            }`}
                          >
                            {preset}
                          </button>
                        ))}
                      </div>
                      <div className="flex items-center gap-2 min-w-0">
                        <input
                          type="text"
                          maxLength={160}
                          value={comment}
                          onChange={(e) => setComment(e.target.value)}
                          placeholder={t('remarkPlaceholder')}
                          className="flex-1 min-w-0 w-full rounded-xl bg-white border-2 border-[#18181B] px-3 py-2 text-xs text-[#18181B] focus:outline-none"
                        />
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => void handleConfirmVote()}
                          className={`px-3.5 py-2 rounded-xl border-2 border-[#18181B] shadow-[2px_2px_0_#18181B] text-xs font-black text-white shrink-0 whitespace-nowrap cursor-pointer disabled:opacity-50 ${
                            draftDecision === 'approve' ? 'bg-[#00A878]' : 'bg-[#FF4D3D]'
                          }`}
                        >
                          {submitting ? t('submittingVoteBtn') : t('submitVoteBtn')}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Verdict-Gated Monetization Split */}
              {verdict.type === 'approved' && (
                <div className="pt-2.5 border-t border-dashed border-[#E5DAC2] space-y-1.5">
                  <div className="text-[11px] font-bold text-[#006B4C]">
                    {t('approvedCompareTitle')}
                  </div>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {buildPriceCompareLinks(request.title, lang).map((link) => (
                      <a
                        key={link.id}
                        href={link.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() =>
                          trackPriceCompareClick(
                            link.id,
                            request.id,
                            request.priceTwd,
                            link.isAffiliate
                          )
                        }
                        className="px-2.5 py-1 rounded-full bg-[#FFFBF2] hover:bg-[#FFD43B] border border-[#18181B] text-[11px] font-black text-[#18181B] transition-colors"
                      >
                        🔎 {link.label} →
                      </a>
                    ))}
                  </div>
                  {hasActiveAffiliatePrefix() && (
                    <div className="text-[10px] font-medium text-[#71717A]">
                      {t('affiliateDisclosure')}
                    </div>
                  )}
                </div>
              )}

              {verdict.type === 'rejected' && (
                <div className="pt-2.5 border-t border-dashed border-[#E5DAC2] space-y-1.5">
                  <div className="text-[11px] font-bold text-[#9A3412]">
                    {t('rejectedCompoundTitle')}{' '}
                    <strong className="text-[#008F66] tabular-nums">{compoundDisplay}</strong>
                  </div>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <a
                      href={getSisterSiteUrl('case_rejected', cleanProductSearchQuery(request.title))}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() =>
                        trackMonetizeClick('case_rejected', 'regretradar_lookup', {
                          case_id: request.id,
                          price_twd: Math.round(request.priceTwd),
                        })
                      }
                      className="px-2.5 py-1 rounded-full bg-[#FFF8D6] hover:bg-[#FFD43B] border border-[#18181B] text-[11px] font-black text-[#18181B] transition-colors"
                    >
                      {t('rejectedRegretBtn')}
                    </a>
                    {onOpenWorkTime && (
                      <button
                        type="button"
                        onClick={() => {
                          trackMonetizeClick('case_rejected', 'open_worktime_compound', {
                            case_id: request.id,
                          });
                          onOpenWorkTime();
                        }}
                        className="px-2.5 py-1 rounded-full bg-[#E6FAF3] hover:bg-[#CCF3E6] border border-[#18181B] text-[11px] font-black text-[#006B4C] transition-colors cursor-pointer"
                      >
                        {t('rejectedWorkTimeBtn')}
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Full Courtroom Threaded Dialogue */}
            <div className="rounded-2xl bg-white border-2 border-[#18181B] p-3.5 space-y-2">
              <div className="text-xs font-black text-[#18181B] flex items-center gap-1.5">
                <MessageSquareText className="w-4 h-4 text-[#00A878]" />
                {t('dialogueTitle', { n: remarksWithText.length })}
              </div>

              {remarksWithText.length === 0 ? (
                <p className="text-xs text-[#71717A] py-3 text-center">{t('noRemarksYet')}</p>
              ) : (
                <div className="space-y-2">
                  {remarksWithText.map((v) => {
                    const isOpReply = v.ownerId === request.ownerId || v.voterAlias.includes('原PO');
                    const liked = Boolean(likedRemarkIds[v.id]);
                    const baseLikes = (v.id.charCodeAt(v.id.length - 1) % 14) + 3;
                    return (
                      <div
                        key={v.id}
                        className={`flex items-start gap-2 text-xs rounded-xl px-3 py-2 border overflow-hidden ${
                          isOpReply
                            ? 'bg-[#FFF8D6] border-[#18181B] ml-3'
                            : 'bg-[#FFFDF7] border-[#EFE6D2]'
                        }`}
                      >
                        <span
                          className={`px-1.5 py-0.5 rounded border border-[#18181B] text-[10px] font-black shrink-0 mt-0.5 ${
                            isOpReply
                              ? 'bg-[#FFD43B] text-[#18181B]'
                              : v.decision === 'approve'
                              ? 'bg-[#E6FAF3] text-[#008F66]'
                              : 'bg-[#FFF0EE] text-[#D92D20]'
                          }`}
                        >
                          {isOpReply ? t('opTag') : v.decision === 'approve' ? '✓' : '✕'}
                        </span>
                        <div className="min-w-0 flex-1 break-words">
                          <span className="font-black text-[#18181B] mr-1.5">{v.voterAlias}:</span>
                          <span className="text-[#27272A] break-words font-medium">{v.comment}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setLikedRemarkIds((prev) => ({ ...prev, [v.id]: !prev[v.id] }))
                          }
                          className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-black shrink-0 border cursor-pointer ${
                            liked
                              ? 'bg-[#FFD43B] border-[#18181B] text-[#18181B]'
                              : 'bg-white border-[#E5DAC2] text-[#71717A]'
                          }`}
                        >
                          <span>🤣</span>
                          <span className="tabular-nums">{baseLikes + (liked ? 1 : 0)}</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Owner Actions */}
            {isOwner && (
              <div className="flex items-center justify-between gap-2 pt-1 min-w-0">
                {!request.resisted && onConfirmResisted ? (
                  <button
                    type="button"
                    onClick={() => void onConfirmResisted(request)}
                    className="flex-1 min-w-0 inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#E6FAF3] border-2 border-[#18181B] text-[#006B4C] text-xs font-black text-left cursor-pointer"
                  >
                    <ShieldCheck className="w-4 h-4 shrink-0" />
                    <span className="break-words">
                      {t('resistedBtn', {
                        amount: formatMoney(fromTwd(request.priceTwd, displayCurrency), displayCurrency, lang),
                      })}
                    </span>
                  </button>
                ) : (
                  <span className="text-xs text-[#008F66] font-black">{t('resistedDone')}</span>
                )}

                {onDelete && (
                  <button
                    type="button"
                    onClick={async () => {
                      await onDelete(request);
                      onClose();
                    }}
                    className="p-2 rounded-xl border-2 border-[#18181B] bg-white text-[#FF4D3D] hover:bg-[#FFF0EE] shrink-0 cursor-pointer"
                    title={t('delete')}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {showMoonModal && (
        <MoonBlockModal
          request={request}
          canVote={!remaining.expired && !userVote}
          onClose={() => setShowMoonModal(false)}
          onFollowHeavenVote={(decision, remark) => onVote(request, decision, remark)}
        />
      )}
    </>
  );
};
