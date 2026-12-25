import React, { useEffect, useRef, useState } from 'react';
import { Gavel, RotateCcw, Sparkles, Volume2, VolumeX, X } from 'lucide-react';
import type { ApprovalRequest, VoteDecision } from '../types';
import { castMoonBlocks, formatMoney, type MoonBlockResult } from '../utils/judgeEngine';
import { playTempleChime, playWoodBlockClack } from '../utils/soundEffects';
import { trackEvent } from '../services/analyticsService';

interface MoonBlockModalProps {
  request: ApprovalRequest;
  canVote: boolean;
  onClose: () => void;
  onFollowHeavenVote: (decision: VoteDecision, remark: string) => Promise<void>;
}

const MoonBlockSvg: React.FC<{ face: 'flat' | 'round'; side: 'left' | 'right' }> = ({
  face,
  side,
}) => {
  const flip = side === 'right' ? 'scale(-1, 1)' : undefined;
  return (
    <svg
      viewBox="0 0 120 120"
      className="w-24 h-24 sm:w-28 sm:h-28 drop-shadow-[0_10px_14px_rgba(122,24,24,0.28)]"
      style={{ transform: flip }}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`wood-${face}-${side}`} x1="0" y1="0" x2="1" y2="1">
          {face === 'round' ? (
            <>
              <stop offset="0%" stopColor="#D63B32" />
              <stop offset="55%" stopColor="#A9231D" />
              <stop offset="100%" stopColor="#721410" />
            </>
          ) : (
            <>
              <stop offset="0%" stopColor="#F4C7A1" />
              <stop offset="55%" stopColor="#DF9E74" />
              <stop offset="100%" stopColor="#B86B46" />
            </>
          )}
        </linearGradient>
      </defs>

      {/* Crescent wooden jiaobei shape */}
      <path
        d="M32 16 C78 14, 106 46, 98 82 C92 104, 68 112, 42 104 C62 84, 62 42, 32 16 Z"
        fill={`url(#wood-${face}-${side})`}
        stroke={face === 'round' ? '#6B130F' : '#9E3228'}
        strokeWidth="4.5"
        strokeLinejoin="round"
      />

      {/* Specular highlight for convex (round) face vs wood grain lines for flat face */}
      {face === 'round' ? (
        <>
          <path
            d="M54 28 C76 34, 88 54, 84 78"
            fill="none"
            stroke="#FF9F8F"
            strokeOpacity="0.55"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <circle cx="72" cy="56" r="5" fill="#FFE0D6" fillOpacity="0.4" />
        </>
      ) : (
        <>
          <path
            d="M46 30 C64 46, 66 74, 52 94"
            fill="none"
            stroke="#9C5634"
            strokeOpacity="0.38"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <path
            d="M58 26 C78 44, 80 74, 64 96"
            fill="none"
            stroke="#9C5634"
            strokeOpacity="0.28"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </>
      )}
    </svg>
  );
};

export const MoonBlockModal: React.FC<MoonBlockModalProps> = ({
  request,
  canVote,
  onClose,
  onFollowHeavenVote,
}) => {
  const [tossCount, setTossCount] = useState(0);
  const [tossing, setTossing] = useState(false);
  const [result, setResult] = useState<MoonBlockResult | null>(null);
  const [muted, setMuted] = useState(false);
  const [voting, setVoting] = useState(false);
  const timerRef = useRef<number | null>(null);

  const performToss = () => {
    if (tossing) return;
    const nextAttempt = tossCount + 1;
    setTossing(true);
    setResult(null);
    setTossCount(nextAttempt);

    // Sync wooden landing clack with block landing phase (~460ms into toss)
    window.setTimeout(() => {
      playWoodBlockClack(muted);
    }, 460);

    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      const outcome = castMoonBlocks(request, nextAttempt);
      setResult(outcome);
      setTossing(false);
      trackEvent('toss_moon_blocks', {
        result_type: outcome.type,
        attempt_count: nextAttempt,
      });
      if (outcome.type === 'li' || outcome.type === 'sheng') {
        playTempleChime(muted);
      }
    }, 960);
  };

  // Auto-toss on first open for immediate delight
  useEffect(() => {
    performToss();
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const isStandingMiracle = result?.type === 'li';
  const leftFace: 'flat' | 'round' =
    result?.type === 'sheng' || result?.type === 'xiao' ? 'flat' : 'round';
  const rightFace: 'flat' | 'round' =
    result?.type === 'xiao' ? 'flat' : 'round';

  const handleFollowHeaven = async () => {
    if (!result || result.type === 'xiao' || voting) return;
    setVoting(true);
    try {
      if (result.type === 'sheng' || result.type === 'li') {
        await onFollowHeavenVote(
          'approve',
          result.type === 'li'
            ? '🏆 剛才竟然擲出百年奇蹟「立筊」！這不買對不起神明顯靈，准！'
            : '🙏 剛才擲出聖筊！連神明都點頭批准了，買！'
        );
      } else {
        await onFollowHeavenVote('reject', '🙏 剛才擲出陰筊！神明怒摔筊杯直接駁回，快冷靜！');
      }
      onClose();
    } finally {
      setVoting(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-[#1B1210]/75 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[430px] max-h-[92dvh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-gradient-to-b from-[#FAF5EB] to-[#F3EAD8] border-t-2 sm:border-2 border-[#18181B] shadow-2xl overflow-hidden pb-safe"
      >
        {/* Temple Header */}
        <div className="px-5 py-3.5 bg-[#8E241E] text-[#FFF8D6] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Sparkles className="w-4 h-4 text-[#FFD43B] shrink-0" />
            <span className="font-seal font-black tracking-widest text-base truncate">
              消費法庭 · 擲筊問天意
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {tossCount > 1 && (
              <span className="px-2 py-0.5 rounded-full bg-[#FFD43B]/20 text-[#FFD43B] text-[10px] font-bold tabular-nums">
                第 {tossCount} 擲
              </span>
            )}
            <button
              type="button"
              onClick={() => setMuted((m) => !m)}
              aria-label={muted ? '開啟音效' : '靜音'}
              className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
              title={muted ? '開啟叩叩音效' : '關閉音效'}
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="關閉擲筊視窗"
              className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="overflow-y-auto overflow-x-hidden">
        {/* Case Summary */}
        <div className="px-5 pt-4 text-center">
          <div className="text-[11px] font-bold text-[#946B34] mb-0.5">本次跪求天庭項目</div>
          <div className="text-base font-extrabold text-[#2A1E19] truncate">
            {request.title} ·{' '}
            <span className="text-[#B8322A] tabular-nums">
              {formatMoney(request.price, request.currency)}
            </span>
          </div>
        </div>

        {/* Animated Stage */}
        <div className="relative h-52 flex flex-col items-center justify-center px-6 my-1 overflow-hidden">
          {/* Subtle glowing altar circle */}
          <div
            className={`absolute w-48 h-48 rounded-full blur-xl pointer-events-none transition-colors ${
              isStandingMiracle ? 'bg-[#F5C542]/55 animate-pulse' : 'bg-[#E6C78E]/30'
            }`}
          />

          <div
            key={tossCount}
            className="relative z-10 flex items-center justify-center gap-5 pt-8"
          >
            <div className="flex flex-col items-center">
              <div
                className={
                  tossing
                    ? 'animate-toss-left'
                    : isStandingMiracle
                    ? 'transition-transform duration-300 -rotate-90 -translate-y-3 scale-105'
                    : 'transition-transform duration-300'
                }
              >
                <MoonBlockSvg face={tossing ? 'round' : leftFace} side="left" />
              </div>
              <div
                className={`w-16 h-3 rounded-full bg-[#5A2D1F]/25 blur-[2px] -mt-1 ${
                  tossing ? 'animate-block-shadow' : ''
                }`}
              />
              {!tossing && result && (
                <span className="mt-1.5 text-[10px] font-bold text-[#8A6A42]">
                  {isStandingMiracle ? '✨ 垂直立起！' : leftFace === 'flat' ? '陽面（平）' : '陰面（凸）'}
                </span>
              )}
            </div>

            <div className="flex flex-col items-center">
              <div
                className={
                  tossing
                    ? 'animate-toss-right'
                    : isStandingMiracle
                    ? 'transition-transform duration-300 rotate-90 -translate-y-3 scale-105'
                    : 'transition-transform duration-300'
                }
              >
                <MoonBlockSvg face={tossing ? 'flat' : rightFace} side="right" />
              </div>
              <div
                className={`w-16 h-3 rounded-full bg-[#5A2D1F]/25 blur-[2px] -mt-1 ${
                  tossing ? 'animate-block-shadow' : ''
                }`}
              />
              {!tossing && result && (
                <span className="mt-1.5 text-[10px] font-bold text-[#8A6A42]">
                  {isStandingMiracle ? '✨ 顯靈奇蹟！' : rightFace === 'flat' ? '陽面（平）' : '陰面（凸）'}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Verdict Result Card */}
        <div className="px-5 pb-5 space-y-3">
          {tossing || !result ? (
            <div className="rounded-2xl bg-white/80 border border-[#E5D5B8] p-4 text-center">
              <div className="text-sm font-extrabold text-[#8E241E] animate-pulse">
                🙏 筊杯翻滾中…正在連線天庭財務部…
              </div>
              <p className="text-[11px] text-[#8E7350] mt-1">
                心誠則靈（月底吃土時特別靈驗）
              </p>
            </div>
          ) : (
            <div className="rounded-2xl p-4 border-2 border-[#18181B] bg-white shadow-[3px_3px_0_#18181B] text-center space-y-3">
              {/* Authentic Vermilion Red Traditional Stamp Seal */}
              <div className="flex justify-center pt-1">
                <div className="animate-stamp inline-flex flex-col items-center justify-center border-[3px] border-[#D62828] rounded-md p-[3px] bg-[#D62828]/[0.07] shadow-[0_2px_0_rgba(214,40,40,0.18)]">
                  <div className="border border-[#D62828]/85 rounded-[3px] px-3.5 py-1.5 flex flex-col items-center">
                    <span className="font-seal font-black text-base sm:text-lg tracking-[0.14em] text-[#D62828] leading-tight">
                      {result.title}
                    </span>
                    <span className="text-[9px] font-seal font-bold tracking-[0.28em] text-[#D62828]/80 mt-0.5">
                      天庭財委會印
                    </span>
                  </div>
                </div>
              </div>

              <p className="text-xs font-bold text-[#18181B] leading-relaxed pt-1">
                {result.message}
              </p>
              {result.subRoast && (
                <p className="pt-2 border-t border-dashed border-[#E7DEC8] text-[11px] font-black text-[#D62828]">
                  {result.subRoast}
                </p>
              )}
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex flex-col gap-2">
            {!tossing && result && result.type !== 'xiao' && canVote && (
              <button
                type="button"
                disabled={voting}
                onClick={() => void handleFollowHeaven()}
                className={`w-full py-3 rounded-full text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 shadow-md cursor-pointer disabled:opacity-50 ${
                  result.type === 'yin'
                    ? 'bg-[#FF4D3D] hover:bg-[#E03A2B]'
                    : 'bg-[#00A878] hover:bg-[#008F66]'
                }`}
              >
                <Gavel className="w-4 h-4" />
                {voting
                  ? '正在蓋章…'
                  : result.type === 'li'
                  ? '神蹟降臨！照立筊直接蓋章「通過」'
                  : result.type === 'sheng'
                  ? '遵旨！照聖筊直接蓋章「通過」'
                  : '遵旨！照陰筊直接蓋章「駁回」'}
              </button>
            )}

            <button
              type="button"
              disabled={tossing}
              onClick={performToss}
              className="w-full py-2.5 rounded-full bg-[#8E241E] hover:bg-[#751C17] text-[#FFF8D6] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {tossing
                ? '擲筊中…'
                : tossCount >= 3
                ? `繼續厚臉皮第 ${tossCount + 1} 次重擲！`
                : '不信邪？再擲一次！'}
            </button>
          </div>
        </div>
        </div>
      </div>
    </div>
  );
};
