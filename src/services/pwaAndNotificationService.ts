export interface NotificationPrefs {
  enabled: boolean;
  onMyRequestVote: boolean;
  onWatchedUpdate: boolean;
  onGroupActivity: boolean;
  onVerdictClosed: boolean;
}

export interface InAppNotification {
  id: string;
  title: string;
  body: string;
  kind: 'vote' | 'watch' | 'group' | 'verdict' | 'system';
  createdAt: number;
  read: boolean;
  requestId?: string;
}

export interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

const PREFS_STORAGE_KEY = 'wallet_judge_notif_prefs_v1';

export const DEFAULT_NOTIFICATION_PREFS: NotificationPrefs = {
  enabled: true,
  onMyRequestVote: true,
  onWatchedUpdate: true,
  onGroupActivity: true,
  onVerdictClosed: true,
};

let swRegistration: ServiceWorkerRegistration | null = null;

export function isStandalonePwa(): boolean {
  if (typeof window === 'undefined') return false;
  const mq = window.matchMedia?.('(display-mode: standalone)')?.matches;
  const iosStandalone =
    'standalone' in window.navigator &&
    Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone);
  return Boolean(mq || iosStandalone);
}

export function isIosDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  );
}

export function isNotificationSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function getNotificationPermission(): NotificationPermission | 'unsupported' {
  if (!isNotificationSupported()) return 'unsupported';
  return Notification.permission;
}

export function loadNotificationPrefs(): NotificationPrefs {
  try {
    const raw = window.localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_NOTIFICATION_PREFS };
    const parsed = JSON.parse(raw) as Partial<NotificationPrefs>;
    return {
      ...DEFAULT_NOTIFICATION_PREFS,
      ...parsed,
    };
  } catch {
    return { ...DEFAULT_NOTIFICATION_PREFS };
  }
}

export function saveNotificationPrefs(prefs: NotificationPrefs): void {
  try {
    window.localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage errors in private browsing
  }
}

export async function registerPwaServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return null;
  }
  try {
    const reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
    swRegistration = reg;
    return reg;
  } catch (err) {
    console.warn('Service Worker registration skipped:', err);
    return null;
  }
}

export async function requestSystemNotificationPermission(): Promise<
  NotificationPermission | 'unsupported'
> {
  if (!isNotificationSupported()) return 'unsupported';
  try {
    const perm = await Notification.requestPermission();
    return perm;
  } catch {
    return Notification.permission;
  }
}

export async function dispatchSystemNotification(params: {
  title: string;
  body: string;
  tag?: string;
  url?: string;
}): Promise<boolean> {
  if (!isNotificationSupported() || Notification.permission !== 'granted') {
    return false;
  }

  const options: NotificationOptions & { vibrate?: number[] } = {
    body: params.body,
    icon: '/icons/icon-192.png',
    badge: '/icons/icon-192.png',
    tag: params.tag ?? `wj-${Date.now()}`,
    vibrate: [110, 50, 110],
    data: { url: params.url ?? '/' },
  };

  try {
    const reg =
      swRegistration ||
      ('serviceWorker' in navigator ? await navigator.serviceWorker.ready : null);
    if (reg && 'showNotification' in reg) {
      await reg.showNotification(params.title, options);
      return true;
    }
  } catch {
    // Fallback to Window Notification API below
  }

  try {
    new Notification(params.title, options);
    return true;
  } catch {
    return false;
  }
}
