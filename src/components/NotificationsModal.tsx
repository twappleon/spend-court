import React from 'react';
import {
  Bell,
  BellOff,
  BellRing,
  CheckCheck,
  Smartphone,
  X,
} from 'lucide-react';
import type {
  InAppNotification,
  NotificationPrefs,
} from '../services/pwaAndNotificationService';
import {
  isIosDevice,
  isStandalonePwa,
} from '../services/pwaAndNotificationService';
import { formatRelativeTime } from '../utils/judgeEngine';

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
        {/* Header */}
        <div className="px-5 py-4 bg-[#FFD43B] border-b-2 border-[#18181B] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#18181B] text-[#FFD43B] flex items-center justify-center">
              <BellRing className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-black text-[#18181B]">通知信箱與推送設定</h2>
              <p className="text-[11px] font-bold text-[#451A03]">開庭審批、圍觀動態即時掌握</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="關閉通知視窗"
            className="w-8 h-8 rounded-full bg-white border-2 border-[#18181B] text-[#18181B] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="overflow-y-auto p-5 space-y-4">
          {/* System Push Permission Card (Enable only — no test button) */}
          <div className="rounded-2xl bg-white border-2 border-[#18181B] shadow-[3px_3px_0_#18181B] p-4 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs font-black text-[#18181B] flex items-center gap-1.5">
                  {permission === 'granted' ? (
                    <>
                      <span className="w-2.5 h-2.5 rounded-full bg-[#00A878] border border-[#18181B]" />
                      系統推播通知已啟用
                    </>
                  ) : permission === 'denied' ? (
                    <>
                      <BellOff className="w-3.5 h-3.5 text-[#FF4D3D]" />
                      瀏覽器已封鎖通知權限
                    </>
                  ) : (
                    <>
                      <Bell className="w-3.5 h-3.5 text-[#B45309]" />
                      尚未開啟系統推播通知
                    </>
                  )}
                </div>
                <p className="text-[11px] text-[#52525B] mt-1 leading-relaxed font-medium">
                  {permission === 'granted'
                    ? '當有人對你的審批單投票、留言吐槽，或你圍觀的案件有新動態時，會立即發送系統通知。'
                    : permission === 'denied'
                    ? '請到瀏覽器網址列左側的網站設定中，將「通知」權限改為允許。'
                    : '開啟後，不用一直盯著畫面也能第一時間知道大家到底准不准你買！'}
                </p>
              </div>
            </div>

            {iosNeedsPwa && (
              <div className="rounded-xl bg-[#FFF8D6] border-2 border-[#18181B] p-3 text-[11px] text-[#451A03] flex items-start justify-between gap-2">
                <div className="flex items-start gap-2">
                  <Smartphone className="w-4 h-4 text-[#B45309] shrink-0 mt-0.5" />
                  <span>
                    <strong>iOS 提示：</strong>iPhone 需先「加入主畫面」安裝成 PWA App，才支援系統級推送通知。
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onOpenInstallGuide}
                  className="px-2.5 py-1 rounded-full bg-[#18181B] text-[#FFD43B] font-black shrink-0 cursor-pointer"
                >
                  看教學
                </button>
              </div>
            )}

            {permission !== 'granted' && permission !== 'unsupported' && (
              <button
                type="button"
                onClick={() => void onRequestPermission()}
                className="px-4 py-2.5 rounded-full bg-[#00A878] hover:bg-[#008F66] border-2 border-[#18181B] shadow-[2px_2px_0_#18181B] active:translate-x-[1px] active:translate-y-[1px] active:shadow-none text-white text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
              >
                <BellRing className="w-3.5 h-3.5" />
                立即開啟系統推送
              </button>
            )}
          </div>

          {/* Granular Toggle Switches */}
          <div className="rounded-2xl bg-white border-2 border-[#18181B] shadow-[3px_3px_0_#18181B] divide-y divide-[#EFE6D2]">
            {[
              {
                key: 'onMyRequestVote' as const,
                title: '我的審批單收到表態與判官一言',
                desc: '有人對你的申請按下通過或駁回時通知你',
              },
              {
                key: 'onWatchedUpdate' as const,
                title: '我圍觀的案件有新動態',
                desc: '追蹤中的熱門審批單有新投票時即時提醒',
              },
              {
                key: 'onGroupActivity' as const,
                title: '私密親友群動態提醒',
                desc: '群組內有新成員加入或新審批單時提醒',
              },
              {
                key: 'onVerdictClosed' as const,
                title: '結案判決書出爐通知',
                desc: '倒數結束確定「准予購買」或「駁回冷靜」時通知',
              },
            ].map((item) => (
              <label
                key={item.key}
                className="flex items-center justify-between gap-3 px-4 py-3 cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="text-xs font-black text-[#18181B]">{item.title}</div>
                  <div className="text-[11px] text-[#71717A]">{item.desc}</div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={prefs[item.key]}
                  onClick={() => togglePref(item.key)}
                  className={`w-11 h-6 rounded-full border-2 border-[#18181B] transition-colors relative shrink-0 cursor-pointer ${
                    prefs[item.key] ? 'bg-[#00A878]' : 'bg-[#E4E4E7]'
                  }`}
                >
                  <span
                    className={`block w-4 h-4 rounded-full bg-white border border-[#18181B] transition-transform ${
                      prefs[item.key] ? 'translate-x-5' : 'translate-x-0.5'
                    }`}
                  />
                </button>
              </label>
            ))}
          </div>

          {/* Notification Inbox History */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xs font-black text-[#18181B]">
                最近開庭通知（{notifications.length}）
              </h3>
              {notifications.some((n) => !n.read) && (
                <button
                  type="button"
                  onClick={onMarkAllRead}
                  className="inline-flex items-center gap-1 text-[11px] font-black text-[#00A878] hover:underline cursor-pointer"
                >
                  <CheckCheck className="w-3.5 h-3.5" /> 全部標為已讀
                </button>
              )}
            </div>

            {notifications.length === 0 ? (
              <div className="rounded-2xl bg-white border-2 border-[#18181B] p-6 text-center">
                <p className="text-xs font-black text-[#18181B]">目前還沒有新通知</p>
                <p className="text-[11px] text-[#71717A] mt-1">
                  發一張審批單或圍觀感興趣的案件，新動態就會即時出現在這裡！
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {notifications.map((n) => (
                  <div
                    key={n.id}
                    className={`rounded-xl p-3 border-2 border-[#18181B] text-xs ${
                      n.read ? 'bg-white' : 'bg-[#E6FAF3] shadow-[2px_2px_0_#18181B]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-0.5">
                      <span className="font-black text-[#18181B]">{n.title}</span>
                      <span className="text-[10px] font-bold text-[#71717A] shrink-0">
                        {formatRelativeTime(n.createdAt)}
                      </span>
                    </div>
                    <p className="text-[#3F3F46] leading-relaxed font-medium">{n.body}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
