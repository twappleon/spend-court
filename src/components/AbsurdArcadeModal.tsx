import React, { useMemo, useRef, useState } from 'react';
import { Flame, RotateCw, Skull, Sparkles, Volume2, VolumeX, X } from 'lucide-react';
import { playTempleChime, playWheelPegTick } from '../utils/soundEffects';
import { formatMoney, getPresetRemarks } from '../utils/judgeEngine';
import { useI18n } from '../i18n';

interface AbsurdArcadeModalProps {
  onClose: () => void;
  onOpenCreateWithAmount?: (price: number) => void;
}

interface WheelSlice {
  label: string;
  short: string;
  color: string;
  textColor: string;
  twist: string;
}

function scheduleAcousticWheelTicks(muted: boolean) {
  if (muted) return;
  const delaysMs = [0, 90, 190, 300, 430, 580, 760, 970, 1220, 1520, 1880, 2320, 2820];
  delaysMs.forEach((ms) => {
    window.setTimeout(() => playWheelPegTick(false), ms);
  });
}

export const AbsurdArcadeModal: React.FC<AbsurdArcadeModalProps> = ({
  onClose,
  onOpenCreateWithAmount,
}) => {
  const { lang, meta, t } = useI18n();
  const presets = getPresetRemarks(lang);
  const curr = meta.defaultCurrency;

  const [mode, setMode] = useState<'beggar' | 'wheel'>('beggar');
  const [buyAmount, setBuyAmount] = useState(curr === 'USD' ? '150' : curr === 'JPY' ? '22000' : '4800');
  const [balance, setBalance] = useState(curr === 'USD' ? '320' : curr === 'JPY' ? '45000' : '9500');
  const [daysLeft, setDaysLeft] = useState('14');

  const [rotation, setRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [winner, setWinner] = useState<WheelSlice | null>(null);
  const [muted, setMuted] = useState(false);
  const timerRef = useRef<number | null>(null);

  const slices: WheelSlice[] = useMemo(
    () => [
      { label: t('stampApproved'), short: '✅', color: '#00A878', textColor: '#FFFFFF', twist: presets.approve[0] },
      { label: t('wtFreeze72h'), short: '🧊 72h', color: '#FFD43B', textColor: '#18181B', twist: presets.reject[2] },
      { label: t('stampRejected'), short: '🛑', color: '#FF4D3D', textColor: '#FFFFFF', twist: presets.reject[0] },
      { label: t('wtFreeze24h'), short: '⏱️ 24h', color: '#2563EB', textColor: '#FFFFFF', twist: presets.reject[1] },
      { label: t('moonBlockBtn'), short: '🙏', color: '#18181B', textColor: '#FFD43B', twist: presets.reject[3] },
      { label: t('blindApprove'), short: '🎉', color: '#F97316', textColor: '#FFFFFF', twist: presets.approve[1] },
      { label: t('blindReject'), short: '🔒', color: '#A855F7', textColor: '#FFFFFF', twist: presets.reject[4] },
      { label: t('wtTabSaved'), short: '🛡️', color: '#10B981', textColor: '#18181B', twist: presets.approve[2] },
    ],
    [t, presets]
  );

  const survival = useMemo(() => {
    const buy = Math.max(0, Number(buyAmount) || 0);
    const bal = Math.max(0, Number(balance) || 0);
    const days = Math.max(1, Math.min(31, Number(daysLeft) || 1));
    const remain = bal - buy;
    const perDay = Math.floor(remain / days);

    if (remain < 0) {
      return {
        remain,
        perDay,
        badge: `🚨 -${formatMoney(Math.abs(remain), curr, lang)}`,
        color: 'bg-[#FF4D3D] text-white',
        roast: presets.reject[1],
      };
    }
    if (perDay < (curr === 'USD' ? 10 : curr === 'JPY' ? 1200 : 150)) {
      return {
        remain,
        perDay,
        badge: `💀 ${formatMoney(perDay, curr, lang)} / d`,
        color: 'bg-[#18181B] text-[#FFD43B]',
        roast: presets.reject[0],
      };
    }
    return {
      remain,
      perDay,
      badge: `✅ ${formatMoney(perDay, curr, lang)} / d`,
      color: 'bg-[#00A878] text-white',
      roast: presets.approve[2],
    };
  }, [buyAmount, balance, daysLeft, curr, lang, presets]);

  const handleSpin = () => {
    if (spinning) return;
    setSpinning(true);
    setWinner(null);
    scheduleAcousticWheelTicks(muted);

    const sliceCount = slices.length;
    const sliceAngle = 360 / sliceCount;
    const targetIdx = Math.floor(Math.random() * sliceCount);
    const targetSliceCenter = targetIdx * sliceAngle + sliceAngle / 2;
    const extraSpins = 360 * (5 + Math.floor(Math.random() * 2));
    const currentMod = rotation % 360;
    const delta = (360 - targetSliceCenter - currentMod + 360) % 360;
    const nextRotation = rotation + extraSpins + delta;

    setRotation(nextRotation);
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      setWinner(slices[targetIdx]);
      setSpinning(false);
      playTempleChime(muted);
    }, 3250);
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-[#18181B]/75 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[460px] max-h-[92dvh] bg-[#FFFBF2] border-t-2 sm:border-2 border-[#18181B] rounded-t-3xl sm:rounded-3xl shadow-[0_-4px_0_#18181B] sm:shadow-[5px_5px_0_#18181B] flex flex-col overflow-hidden pb-safe"
      >
        <div className="px-5 py-3.5 bg-[#FFD43B] border-b-2 border-[#18181B] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Flame className="w-5 h-5 text-[#18181B] shrink-0" />
            <h2 className="text-base font-black text-[#18181B] tracking-tight truncate">
              {t('arcadeTitle')}
            </h2>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {mode === 'wheel' && (
              <button
                type="button"
                onClick={() => setMuted((m) => !m)}
                className="w-8 h-8 rounded-full bg-white border-2 border-[#18181B] flex items-center justify-center cursor-pointer"
              >
                {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label={t('close')}
              className="w-8 h-8 rounded-full bg-white border-2 border-[#18181B] flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4 text-[#18181B]" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 p-3.5 pb-2 shrink-0">
          <button
            type="button"
            onClick={() => setMode('beggar')}
            className={`py-2.5 rounded-xl border-2 border-[#18181B] text-xs font-black inline-flex items-center justify-center gap-1.5 cursor-pointer ${
              mode === 'beggar'
                ? 'bg-[#FF4D3D] text-white shadow-[2px_2px_0_#18181B]'
                : 'bg-white text-[#18181B] hover:bg-[#FFF3CC]'
            }`}
          >
            <Skull className="w-4 h-4" />
            {t('arcadeTabBroke')}
          </button>
          <button
            type="button"
            onClick={() => setMode('wheel')}
            className={`py-2.5 rounded-xl border-2 border-[#18181B] text-xs font-black inline-flex items-center justify-center gap-1.5 cursor-pointer ${
              mode === 'wheel'
                ? 'bg-[#00A878] text-white shadow-[2px_2px_0_#18181B]'
                : 'bg-white text-[#18181B] hover:bg-[#E6FAF3]'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            {t('arcadeTabWheel')}
          </button>
        </div>

        <div className="overflow-y-auto overflow-x-hidden px-4 pb-5 pt-2">
          {mode === 'beggar' ? (
            <div className="space-y-3.5">
              <div className="rounded-2xl bg-white border-2 border-[#18181B] shadow-[3px_3px_0_#18181B] p-4 space-y-3">
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="min-w-0">
                    <label className="block text-[11px] font-black text-[#18181B] mb-1">
                      {t('createPriceLabel')} ({curr})
                    </label>
                    <input
                      type="number"
                      inputMode="numeric"
                      value={buyAmount}
                      onChange={(e) => setBuyAmount(e.target.value)}
                      className="w-full min-w-0 rounded-xl bg-[#FFFBF2] border-2 border-[#18181B] px-3 py-2 text-sm font-black text-[#FF4D3D] tabular-nums"
                    />
                  </div>
                  <div className="min-w-0">
                    <label className="block text-[11px] font-black text-[#18181B] mb-1">
                      {t('arcadeBrokeBalance')} ({curr})
                    </label>
                    <input
                      type="number"
                      inputMode="numeric"
                      value={balance}
                      onChange={(e) => setBalance(e.target.value)}
                      className="w-full min-w-0 rounded-xl bg-[#FFFBF2] border-2 border-[#18181B] px-3 py-2 text-sm font-black text-[#00A878] tabular-nums"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-black text-[#18181B] mb-1">
                    {t('arcadeBrokeDays')}
                  </label>
                  <input
                    type="number"
                    inputMode="numeric"
                    min="1"
                    max="31"
                    value={daysLeft}
                    onChange={(e) => setDaysLeft(e.target.value)}
                    className="w-full min-w-0 rounded-xl bg-[#FFFBF2] border-2 border-[#18181B] px-3 py-2 text-sm font-black tabular-nums"
                  />
                </div>
              </div>

              <div className="rounded-2xl bg-white border-2 border-[#18181B] shadow-[3px_3px_0_#18181B] p-4 space-y-2.5 text-center">
                <div className="text-[11px] font-black text-[#71717A]">{t('arcadeBrokeResult')}</div>
                <span
                  className={`inline-block px-3.5 py-1.5 rounded-full border-2 border-[#18181B] text-base font-black tabular-nums ${survival.color}`}
                >
                  {survival.badge}
                </span>
                <p className="text-xs font-bold text-[#3F3F46] leading-relaxed">{survival.roast}</p>
                {onOpenCreateWithAmount && (
                  <button
                    type="button"
                    onClick={() => {
                      const amt = Number(buyAmount) || 0;
                      onClose();
                      if (amt > 0) onOpenCreateWithAmount(amt);
                    }}
                    className="w-full py-2.5 rounded-xl bg-[#FFD43B] border-2 border-[#18181B] shadow-[2px_2px_0_#18181B] text-xs font-black text-[#18181B] cursor-pointer"
                  >
                    ⚖️ {t('arcadeWheelSendCourt')}
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-4 text-center">
              <div className="relative w-64 h-64 mx-auto my-2">
                <div className="absolute -top-2 left-1/2 -translate-x-1/2 z-20 w-0 h-0 border-l-[10px] border-r-[10px] border-t-[18px] border-l-transparent border-r-transparent border-t-[#18181B]" />
                <div
                  className="w-full h-full rounded-full border-4 border-[#18181B] shadow-[4px_4px_0_#18181B] overflow-hidden relative"
                  style={{
                    transform: `rotate(${rotation}deg)`,
                    transition: spinning ? 'transform 3.2s cubic-bezier(0.17, 0.67, 0.12, 0.99)' : 'none',
                    background: `conic-gradient(${slices
                      .map(
                        (s, i) =>
                          `${s.color} ${(i * 360) / slices.length}deg ${((i + 1) * 360) / slices.length}deg`
                      )
                      .join(', ')})`,
                  }}
                >
                  {slices.map((s, i) => {
                    const angle = (i * 360) / slices.length + 180 / slices.length;
                    return (
                      <div
                        key={i}
                        style={{
                          transform: `rotate(${angle}deg)`,
                          color: s.textColor,
                        }}
                        className="absolute inset-0 flex justify-center pt-5 text-xs font-black pointer-events-none"
                      >
                        <span>{s.short}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {winner && (
                <div className="rounded-2xl bg-white border-2 border-[#18181B] shadow-[3px_3px_0_#18181B] p-3.5 space-y-1.5">
                  <div className="text-base font-black text-[#18181B]">{winner.label}</div>
                  <p className="text-xs font-medium text-[#52525B] leading-relaxed">{winner.twist}</p>
                </div>
              )}

              <button
                type="button"
                disabled={spinning}
                onClick={handleSpin}
                className="w-full py-3 rounded-full bg-[#00A878] hover:bg-[#008F66] border-2 border-[#18181B] shadow-[3px_3px_0_#18181B] text-white text-sm font-black inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <RotateCw className={`w-4 h-4 ${spinning ? 'animate-spin' : ''}`} />
                {spinning ? t('arcadeWheelSpinning') : t('arcadeWheelSpinBtn')}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
