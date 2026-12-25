import React, { useMemo, useRef, useState } from 'react';
import { Flame, RotateCw, Skull, Sparkles, Volume2, VolumeX, X } from 'lucide-react';
import { playTempleChime, playWheelPegTick } from '../utils/soundEffects';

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

const WHEEL_SLICES: WheelSlice[] = [
  {
    label: '立刻刷卡！',
    short: '立刻買',
    color: '#00A878',
    textColor: '#FFFFFF',
    twist: '⚡ 神反轉：准你立刻下單！但規則是——刷多少錢，今天就要同步轉等額進「不能動的存款帳戶」！敢嗎？',
  },
  {
    label: '冷凍 72 小時',
    short: '冷凍3天',
    color: '#FFD43B',
    textColor: '#18181B',
    twist: '🧊 放進購物車冷靜 3 天！根據消費法庭統計，72 小時後你連這東西長怎樣都會忘記！',
  },
  {
    label: '改買珍奶壓驚',
    short: '買珍奶',
    color: '#FF4D3D',
    textColor: '#FFFFFF',
    twist: '🧋 立刻出門買一杯 65 元微糖去冰珍奶壓壓驚！喝完如果還想買，再回來開庭（通常喝完就飽到不想買了）。',
  },
  {
    label: '做 30 下深蹲',
    short: '30深蹲',
    color: '#2563EB',
    textColor: '#FFFFFF',
    twist: '🏃 原地立刻做 30 下深蹲！做完腿軟還堅持要買，代表是真愛；懶得做就直接把網頁關掉！',
  },
  {
    label: '反轉：買更貴的?!',
    short: '買更貴?!',
    color: '#18181B',
    textColor: '#FFD43B',
    twist: '🤯 案情大逆轉：轉盤叫你改買更貴的頂規版…開玩笑的啦！這叫以毒攻毒，看到更貴的價格你是不是瞬間清醒了？',
  },
  {
    label: '打給媽媽請示',
    short: '問媽媽',
    color: '#F97316',
    textColor: '#FFFFFF',
    twist: '📞 現在立刻傳商品連結給媽媽或另一半！只要你敢傳而且對方沒罵你，本庭立刻蓋章通過！',
  },
  {
    label: '超商 65 折反省',
    short: '乞丐超人',
    color: '#A855F7',
    textColor: '#FFFFFF',
    twist: '🏪 今晚 8 點準時去超商巡田水搶 65 折貼紙！體驗完乞丐超人精神，看你還敢不敢亂花錢！',
  },
  {
    label: '原地省下來！',
    short: '省下來',
    color: '#10B981',
    textColor: '#18181B',
    twist: '💸 恭喜抽中最高智慧大獎！不買現賺 100%，立刻省下來當下個月房租或出國基金！',
  },
];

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
  const [mode, setMode] = useState<'beggar' | 'wheel'>('beggar');

  const [buyAmount, setBuyAmount] = useState('4800');
  const [balance, setBalance] = useState('9500');
  const [daysLeft, setDaysLeft] = useState('14');

  const [rotation, setRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [winner, setWinner] = useState<WheelSlice | null>(null);
  const [muted, setMuted] = useState(false);
  const timerRef = useRef<number | null>(null);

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
        badge: '🚨 負債穿越時空級',
        color: 'bg-[#FF4D3D] text-white',
        meal: '下個月薪水已提前陣亡',
        roast: `買完瞬間倒欠 NT$${Math.abs(remain).toLocaleString('zh-TW')}！神反轉：你不是在購物，你是在幫銀行貢獻循環利息！`,
      };
    }
    if (perDay < 50) {
      return {
        remain,
        perDay,
        badge: '🌿 光合作用吸空氣級',
        color: 'bg-[#18181B] text-[#FFD43B]',
        meal: '每日預算連科學麵都要切半吃',
        roast: `接下來 ${days} 天每天只剩 NT$${perDay}！建議立刻練習太陽能充電，順便打聽附近哪家宮廟有免費平安粥！`,
      };
    }
    if (perDay < 150) {
      return {
        remain,
        perDay,
        badge: '🏪 超商 65 折乞丐超人',
        color: 'bg-[#FF4D3D] text-white',
        meal: '每晚 20:00 準時巡田水',
        roast: `每天 NT$${perDay} 伙食費！恭喜正式晉升「超商 i 珍食特種兵」，店員看到你都會主動讓出貼紙區！`,
      };
    }
    if (perDay < 350) {
      return {
        remain,
        perDay,
        badge: '🍱 便當不加滷蛋級',
        color: 'bg-[#FFD43B] text-[#18181B]',
        meal: '勉強活著但手搖飲只能喝白開水',
        roast: `每天剩 NT$${perDay}，雖然餓不死，但只要同事約訂一次下午茶，你整個禮拜的預算就會當場崩盤！`,
      };
    }
    return {
      remain,
      perDay,
      badge: '🥩 財富自由乾爹級',
      color: 'bg-[#00A878] text-white',
      meal: '每天還能加點兩顆滷蛋配珍奶',
      roast: `買完每天還有 NT$${perDay} 可以花！乾爹請受小弟一拜，但還是建議先發上廣場讓大家嫉妒一下！`,
    };
  }, [buyAmount, balance, daysLeft]);

  const handleSpin = () => {
    if (spinning) return;
    setSpinning(true);
    setWinner(null);
    scheduleAcousticWheelTicks(muted);

    const sliceCount = WHEEL_SLICES.length;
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
      setWinner(WHEEL_SLICES[targetIdx]);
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
        {/* Header */}
        <div className="px-5 py-3.5 bg-[#FFD43B] border-b-2 border-[#18181B] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Flame className="w-5 h-5 text-[#18181B] shrink-0" />
            <h2 className="text-base font-black text-[#18181B] tracking-tight truncate">
              荒唐活動廳 · 滅火遊樂場
            </h2>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {mode === 'wheel' && (
              <button
                type="button"
                onClick={() => setMuted((m) => !m)}
                aria-label={muted ? '開啟音效' : '靜音'}
                className="w-8 h-8 rounded-full bg-white border-2 border-[#18181B] flex items-center justify-center cursor-pointer"
              >
                {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="關閉荒唐活動廳"
              className="w-8 h-8 rounded-full bg-white border-2 border-[#18181B] flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4 text-[#18181B]" />
            </button>
          </div>
        </div>

        {/* Mode Switcher */}
        <div className="grid grid-cols-2 gap-2 p-3.5 pb-2 shrink-0">
          <button
            type="button"
            onClick={() => setMode('beggar')}
            className={`py-2.5 rounded-xl border-2 border-[#18181B] text-xs font-black inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              mode === 'beggar'
                ? 'bg-[#FF4D3D] text-white shadow-[2px_2px_0_#18181B]'
                : 'bg-white text-[#18181B] hover:bg-[#FFF3CC]'
            }`}
          >
            <Skull className="w-4 h-4" />
            月底吃土模擬器
          </button>
          <button
            type="button"
            onClick={() => setMode('wheel')}
            className={`py-2.5 rounded-xl border-2 border-[#18181B] text-xs font-black inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              mode === 'wheel'
                ? 'bg-[#00A878] text-white shadow-[2px_2px_0_#18181B]'
                : 'bg-white text-[#18181B] hover:bg-[#E6FAF3]'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            神反轉命運轉盤
          </button>
        </div>

        <div className="overflow-y-auto overflow-x-hidden px-4 pb-5 pt-2">
          {mode === 'beggar' ? (
            <div className="space-y-3.5">
              <div className="rounded-2xl bg-white border-2 border-[#18181B] shadow-[3px_3px_0_#18181B] p-4 space-y-3">
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="min-w-0">
                    <label className="block text-[11px] font-black text-[#18181B] mb-1">
                      想買的金額 (NT$)
                    </label>
                    <input
                      type="number"
                      inputMode="numeric"
                      value={buyAmount}
                      onChange={(e) => setBuyAmount(e.target.value)}
                      className="w-full min-w-0 rounded-xl bg-[#FFFBF2] border-2 border-[#18181B] px-3 py-2 text-sm font-black text-[#FF4D3D] tabular-nums focus:outline-none"
                    />
                  </div>
                  <div className="min-w-0">
                    <label className="block text-[11px] font-black text-[#18181B] mb-1">
                      目前戶頭餘額 (NT$)
                    </label>
                    <input
                      type="number"
                      inputMode="numeric"
                      value={balance}
                      onChange={(e) => setBalance(e.target.value)}
                      className="w-full min-w-0 rounded-xl bg-[#FFFBF2] border-2 border-[#18181B] px-3 py-2 text-sm font-black text-[#18181B] tabular-nums focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-[11px] font-black text-[#18181B] mb-1">
                    <span>距離下次發薪還有幾天？</span>
                    <span className="text-[#FF4D3D] tabular-nums">{daysLeft} 天</span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={30}
                    value={daysLeft}
                    onChange={(e) => setDaysLeft(e.target.value)}
                    className="w-full accent-[#FF4D3D] cursor-pointer"
                  />
                </div>
              </div>

              {/* Survival Verdict Card */}
              <div className="rounded-2xl bg-white border-2 border-[#18181B] shadow-[4px_4px_0_#18181B] p-4 text-center space-y-2.5">
                <div
                  className={`inline-block px-3.5 py-1 rounded-full border-2 border-[#18181B] text-xs font-black ${survival.color}`}
                >
                  {survival.badge}
                </div>

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <div className="rounded-xl bg-[#FFFBF2] border border-[#E7DEC8] p-2.5">
                    <div className="text-[10px] font-bold text-[#71717A]">買完戶頭剩餘</div>
                    <div
                      className={`text-lg font-black tabular-nums ${
                        survival.remain < 0 ? 'text-[#FF4D3D]' : 'text-[#18181B]'
                      }`}
                    >
                      NT${survival.remain.toLocaleString('zh-TW')}
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#FFFBF2] border border-[#E7DEC8] p-2.5">
                    <div className="text-[10px] font-bold text-[#71717A]">每日活命伙食費</div>
                    <div
                      className={`text-lg font-black tabular-nums ${
                        survival.perDay < 150 ? 'text-[#FF4D3D]' : 'text-[#00A878]'
                      }`}
                    >
                      NT${survival.perDay.toLocaleString('zh-TW')}/天
                    </div>
                  </div>
                </div>

                <div className="text-xs font-extrabold text-[#18181B]">
                  🍽️ 預估伙食：{survival.meal}
                </div>
                <p className="rounded-xl bg-[#FFF8D6] border border-[#F5C423] p-3 text-xs font-bold text-[#451A03] leading-relaxed text-left">
                  {survival.roast}
                </p>

                {onOpenCreateWithAmount && Number(buyAmount) > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenCreateWithAmount(Number(buyAmount));
                    }}
                    className="w-full py-2.5 rounded-full bg-[#18181B] text-[#FFD43B] text-xs font-black hover:opacity-95 cursor-pointer"
                  >
                    不服氣？把 NT${Number(buyAmount).toLocaleString('zh-TW')} 丟上廣場公審！
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center space-y-4">
              {/* Wheel Container */}
              <div className="relative pt-4 pb-1">
                {/* Top Pointer */}
                <div className="absolute top-1 left-1/2 -translate-x-1/2 z-20 w-0 h-0 border-l-[12px] border-l-transparent border-r-[12px] border-r-transparent border-t-[22px] border-t-[#18181B] drop-shadow-sm" />

                <div
                  className="w-64 h-64 rounded-full border-4 border-[#18181B] shadow-[4px_4px_0_#18181B] overflow-hidden relative"
                  style={{
                    transform: `rotate(${rotation}deg)`,
                    transition: spinning
                      ? 'transform 3.2s cubic-bezier(0.16, 0.92, 0.22, 1)'
                      : 'none',
                  }}
                >
                  <svg viewBox="0 0 200 200" className="w-full h-full">
                    {WHEEL_SLICES.map((slice, i) => {
                      const angle = 360 / WHEEL_SLICES.length;
                      const startDeg = i * angle - 90;
                      const endDeg = startDeg + angle;
                      const rad1 = (startDeg * Math.PI) / 180;
                      const rad2 = (endDeg * Math.PI) / 180;
                      const x1 = 100 + 100 * Math.cos(rad1);
                      const y1 = 100 + 100 * Math.sin(rad1);
                      const x2 = 100 + 100 * Math.cos(rad2);
                      const y2 = 100 + 100 * Math.sin(rad2);
                      const midDeg = startDeg + angle / 2;
                      return (
                        <g key={slice.label}>
                          <path
                            d={`M 100 100 L ${x1} ${y1} A 100 100 0 0 1 ${x2} ${y2} Z`}
                            fill={slice.color}
                            stroke="#18181B"
                            strokeWidth="2"
                          />
                          <text
                            x="100"
                            y="100"
                            fill={slice.textColor}
                            fontSize="9.5"
                            fontWeight="900"
                            textAnchor="middle"
                            transform={`rotate(${midDeg + 90}, 100, 100) translate(0, -64)`}
                          >
                            {slice.short}
                          </text>
                        </g>
                      );
                    })}
                    <circle cx="100" cy="100" r="18" fill="#FFFBF2" stroke="#18181B" strokeWidth="4" />
                    <text
                      x="100"
                      y="104"
                      textAnchor="middle"
                      fontSize="11"
                      fontWeight="900"
                      fill="#18181B"
                    >
                      判
                    </text>
                  </svg>
                </div>
              </div>

              {winner ? (
                <div className="w-full rounded-2xl bg-white border-2 border-[#18181B] shadow-[3px_3px_0_#18181B] p-4 text-center space-y-1.5">
                  <div className="inline-block px-3 py-0.5 rounded-full bg-[#FFD43B] border-2 border-[#18181B] text-xs font-black text-[#18181B]">
                    命運開獎：{winner.label}
                  </div>
                  <p className="text-xs font-bold text-[#18181B] leading-relaxed pt-1">
                    {winner.twist}
                  </p>
                </div>
              ) : (
                <p className="text-xs font-bold text-[#71717A] text-center">
                  {spinning ? '🎡 命運齒輪高速旋轉中…誰都逃不掉！' : '按下旋轉，讓荒唐命運決定你的荷包生死！'}
                </p>
              )}

              <button
                type="button"
                disabled={spinning}
                onClick={handleSpin}
                className="w-full py-3 rounded-full bg-[#FF4D3D] hover:bg-[#E03A2B] border-2 border-[#18181B] shadow-[3px_3px_0_#18181B] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none text-white text-sm font-black inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                <RotateCw className={`w-4 h-4 ${spinning ? 'animate-spin' : ''}`} />
                {spinning ? '轉盤狂轉中…' : '啟動神反轉命運轉盤！'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
