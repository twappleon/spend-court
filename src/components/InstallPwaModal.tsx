import React from 'react';
import { Download, PlusSquare, Share, Smartphone, X } from 'lucide-react';
import { isIosDevice } from '../services/pwaAndNotificationService';
import { useI18n } from '../i18n';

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
  const { t } = useI18n();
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
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/icons/icon-192.png"
              alt={t('brandName')}
              className="w-11 h-11 rounded-2xl shadow-xs shrink-0"
            />
            <div className="min-w-0">
              <h2 className="text-base font-extrabold text-[#18181B] truncate">{t('pwaModalTitle')}</h2>
              <p className="text-[11px] text-[#7D8A84] truncate">{t('brandTagline')}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('close')}
            className="w-8 h-8 rounded-full bg-[#F7F1E3] text-[#55635D] flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {canPromptInstall ? (
          <div className="space-y-4">
            <p className="text-xs text-[#4D5B55] leading-relaxed">{t('notifCardDisabled')}</p>
            <button
              type="button"
              onClick={() => void onTriggerNativeInstall()}
              className="w-full py-3 rounded-full bg-[#00A878] hover:bg-[#008F66] text-white text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-[#00A878]/20"
            >
              <Download className="w-4 h-4" />
              {t('pwaInstallBtn')}
            </button>
          </div>
        ) : ios ? (
          <div className="space-y-3">
            <div className="rounded-2xl bg-[#FFF9EB] border border-[#E6EAE2] p-3.5 space-y-3 text-xs">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-xl bg-white border border-[#18181B] text-[#00A878] flex items-center justify-center shrink-0">
                  <Share className="w-4 h-4" />
                </div>
                <div className="font-bold text-[#18181B]">1. Safari Share (⬆️)</div>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-xl bg-white border border-[#18181B] text-[#00A878] flex items-center justify-center shrink-0">
                  <PlusSquare className="w-4 h-4" />
                </div>
                <div className="font-bold text-[#18181B]">2. Add to Home Screen (+)</div>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-full py-2.5 rounded-full bg-[#00A878] text-white text-xs font-bold cursor-pointer"
            >
              {t('confirm')}
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="rounded-2xl bg-[#FFF9EB] border border-[#E6EAE2] p-4 flex items-start gap-3 text-xs text-[#4C5A54]">
              <Smartphone className="w-5 h-5 text-[#00A878] shrink-0 mt-0.5" />
              <p className="leading-relaxed">
                Menu (⋮) → <strong>{t('pwaInstallBtn')}</strong>
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-full py-2.5 rounded-full bg-[#00A878] text-white text-xs font-bold cursor-pointer"
            >
              {t('close')}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
