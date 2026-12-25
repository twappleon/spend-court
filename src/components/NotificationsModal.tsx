import React from 'react';
import { Bell, BellOff, BellRing, CheckCheck, Smartphone, X } from 'lucide-react';
import type { InAppNotification, NotificationPrefs } from '../services/pwaAndNotificationService';
import { isIosDevice, isStandalonePwa } from '../services/pwaAndNotificationService';
import { formatRelativeTime } from '../utils/judgeEngine';
import { useI18n } from '../i18n';

interface NotificationsModalProps {
  permission: NotificationPermission | 'unsupported';
  prefs: NotificationPrefs;
  notifications: InAppNotification[];
  onClose: () => void;
  onRequestPermission: () => Promise<void>;
  onUpdatePrefs: (next: NotificationPrefs) => void;
  onMarkAllRead: () => void;
  onOpenInstallGuide: () => void;
}

export const NotificationsModal: React.FC<NotificationsModalProps> = ({
  permission,
  prefs,
  notifications,
  onClose,
  onRequestPermission,
  onUpdatePrefs,
  onMarkAllRead,
  onOpenInstallGuide,
}) => {
  const { lang, t } = useI18n();
  const iosNeedsPwa = isIosDevice() && !isStandalonePwa();

  const togglePref = (key: keyof NotificationPrefs) => {
    onUpdatePrefs({ ...prefs, [key]: !prefs[key] });
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-[#18181B]/70 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[480px] bg-[#FFFBF2] border-t-2 sm:border-2 border-[#18181B] rounded-t-3xl sm:rounded-3xl max-h-[90dvh] flex flex-col shadow-[0_-4px_0_#18181B] sm:shadow-[5px_5px_0_#18181B] overflow-hidden pb-safe"
      >
        <div className="px-5 py-4 bg-[#FFD43B] border-b-2 border-[#18181B] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-[#18181B] text-[#FFD43B] flex items-center justify-center shrink-0">
              <BellRing className="w-4 h-4" />
            </div>
            <h2 className="text-base font-black text-[#18181B] truncate">{t('notifModalTitle')}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('close')}
            className="w-8 h-8 rounded-full bg-white border-2 border-[#18181B] text-[#18181B] flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="overflow-y-auto p-5 space-y-4">
          <div className="rounded-2xl bg-white border-2 border-[#18181B] shadow-[3px_3px_0_#18181B] p-4 space-y-3">
            <div className="text-xs font-black text-[#18181B] flex items-center gap-1.5">
              {permission === 'granted' ? (
                <>
                  <span className="w-2.5 h-2.5 rounded-full bg-[#00A878] border border-[#18181B]" />
                  {t('notifCardEnabled')}
                </>
              ) : permission === 'denied' ? (
                <>
                  <BellOff className="w-3.5 h-3.5 text-[#FF4D3D]" />
                  {t('notifCardDisabled')}
                </>
              ) : (
                <>
                  <Bell className="w-3.5 h-3.5 text-[#B45309]" />
                  {t('notifCardDisabled')}
                </>
              )}
            </div>

            {iosNeedsPwa && (
              <div className="rounded-xl bg-[#FFF8D6] border-2 border-[#18181B] p-3 text-[11px] text-[#451A03] flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-bold">
                  <Smartphone className="w-4 h-4 text-[#B45309] shrink-0" />
                  iOS PWA
                </span>
                <button
                  type="button"
                  onClick={onOpenInstallGuide}
                  className="px-2.5 py-1 rounded-full bg-[#18181B] text-[#FFD43B] font-black shrink-0 cursor-pointer"
                >
                  {t('pwaInstallBtn')}
                </button>
              </div>
            )}

            {permission !== 'granted' && permission !== 'unsupported' && (
              <button
                type="button"
                onClick={() => void onRequestPermission()}
                className="px-4 py-2.5 rounded-full bg-[#00A878] hover:bg-[#008F66] border-2 border-[#18181B] shadow-[2px_2px_0_#18181B] text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
              >
                <BellRing className="w-3.5 h-3.5" />
                {t('notifEnableBtn')}
              </button>
            )}
          </div>

          <div className="rounded-2xl bg-white border-2 border-[#18181B] shadow-[3px_3px_0_#18181B] divide-y divide-[#EFE6D2]">
            {(['onMyRequestVote', 'onWatchedUpdate', 'onGroupActivity'] as const).map((key) => (
              <label key={key} className="flex items-center justify-between gap-3 p-3.5 cursor-pointer">
                <span className="text-xs font-black text-[#18181B]">
                  {key === 'onMyRequestVote'
                    ? t('profileTabMine', { n: '•' })
                    : key === 'onWatchedUpdate'
                    ? t('profileTabWatched', { n: '•' })
                    : t('groupsTitle')}
                </span>
                <input
                  type="checkbox"
                  checked={prefs[key]}
                  onChange={() => togglePref(key)}
                  className="w-4 h-4 accent-[#00A878] cursor-pointer"
                />
              </label>
            ))}
          </div>

          {notifications.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-[#18181B]">({notifications.length})</span>
                <button
                  type="button"
                  onClick={onMarkAllRead}
                  className="text-[11px] font-black text-[#00A878] inline-flex items-center gap-1 cursor-pointer"
                >
                  <CheckCheck className="w-3.5 h-3.5" /> {t('confirm')}
                </button>
              </div>
              {notifications.map((n) => (
                <div
                  key={n.id}
                  className="rounded-xl bg-white border border-[#E5DAC2] p-3 text-xs space-y-0.5"
                >
                  <div className="font-black text-[#18181B]">{n.title}</div>
                  <div className="text-[#52525B]">{n.body}</div>
                  <div className="text-[10px] text-[#71717A]">{formatRelativeTime(n.createdAt, lang)}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
