import React from 'react';
import { Download, PlusSquare, Share, Smartphone, X } from 'lucide-react';
import { isIosDevice } from '../services/pwaAndNotificationService';

interface InstallPwaModalProps {
  canPromptInstall: boolean;
  onTriggerNativeInstall: () => Promise<void>;
  onClose: () => void;
}

export const InstallPwaModal: React.FC<InstallPwaModalProps> = ({
  canPromptInstall,
  onTriggerNativeInstall,
  onClose,
}) => {
  const ios = isIosDevice();

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-[#18181B]/70 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[440px] bg-white border-t-2 sm:border-2 border-[#18181B] rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl pb-safe"
      >
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <img
              src="/icons/icon-192.png"
              alt="消費法庭圖示"
              className="w-11 h-11 rounded-2xl shadow-xs"
            />
            <div>
              <h2 className="text-base font-extrabold text-[#18181B]">安裝「消費法庭」到桌面</h2>
              <p className="text-[11px] text-[#7D8A84]">全螢幕原生手感 · 離線快開 · 支援通知推送</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="關閉安裝引導"
            className="w-8 h-8 rounded-full bg-[#F7F1E3] text-[#55635D] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {canPromptInstall ? (
          <div className="space-y-4">
            <p className="text-xs text-[#4D5B55] leading-relaxed">
              免經過應用商店、幾乎不佔空間，點下方按鈕即可把「消費法庭」加到手機主畫面或電腦桌面，隨時一秒開庭審案！
            </p>
            <button
              type="button"
              onClick={() => void onTriggerNativeInstall()}
              className="w-full py-3 rounded-full bg-[#00A878] hover:bg-[#008F66] text-white text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-[#00A878]/20"
            >
              <Download className="w-4 h-4" />
              立即安裝消費法庭 App
            </button>
          </div>
        ) : ios ? (
          <div className="space-y-3">
            <p className="text-xs text-[#4D5B55] leading-relaxed">
              在 iPhone / iPad 的 Safari 瀏覽器只要兩步即可安裝，安裝後也能開啟 iOS 推送通知：
            </p>
            <div className="rounded-2xl bg-[#FFF9EB] border border-[#E6EAE2] p-3.5 space-y-3 text-xs">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-xl bg-white border border-[#18181B] text-[#00A878] flex items-center justify-center shrink-0">
                  <Share className="w-4 h-4" />
                </div>
                <div>
                  <div className="font-bold text-[#18181B]">步驟 1：點底部「分享」按鈕</div>
                  <div className="text-[11px] text-[#75827C]">位於 Safari 工具列正下方中央</div>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-xl bg-white border border-[#18181B] text-[#00A878] flex items-center justify-center shrink-0">
                  <PlusSquare className="w-4 h-4" />
                </div>
                <div>
                  <div className="font-bold text-[#18181B]">步驟 2：選擇「加入主畫面」</div>
                  <div className="text-[11px] text-[#75827C]">點右上角「新增」即完成安裝！</div>
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-full py-2.5 rounded-full bg-[#00A878] text-white text-xs font-bold cursor-pointer"
            >
              我知道了
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="rounded-2xl bg-[#FFF9EB] border border-[#E6EAE2] p-4 flex items-start gap-3 text-xs text-[#4C5A54]">
              <Smartphone className="w-5 h-5 text-[#00A878] shrink-0 mt-0.5" />
              <p className="leading-relaxed">
                請點選瀏覽器右上角選單（⋮）並選擇<strong>「安裝應用程式」</strong>或<strong>「加到主畫面」</strong>，即可獲得完整獨立 App 體驗。
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-full py-2.5 rounded-full bg-[#00A878] text-white text-xs font-bold cursor-pointer"
            >
              關閉
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
