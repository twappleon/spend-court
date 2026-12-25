import { getAnalytics, isSupported, logEvent, setUserId, type Analytics } from 'firebase/analytics';
import { app, activeMeasurementId } from '../firebase';

let analyticsPromise: Promise<Analytics | null> | null = null;

function initAnalytics(): Promise<Analytics | null> {
  if (analyticsPromise) return analyticsPromise;
  if (typeof window === 'undefined' || !activeMeasurementId) {
    analyticsPromise = Promise.resolve(null);
    return analyticsPromise;
  }
  analyticsPromise = isSupported()
    .then((supported) => {
      if (!supported) return null;
      return getAnalytics(app);
    })
    .catch(() => null);
  return analyticsPromise;
}

export function trackEvent(
  eventName: string,
  params?: Record<string, string | number | boolean | undefined>
): void {
  if (typeof window === 'undefined' || !activeMeasurementId) return;
  void initAnalytics().then((analytics) => {
    if (!analytics) return;
    const cleanParams: Record<string, string | number | boolean> = {};
    if (params) {
      for (const [k, v] of Object.entries(params)) {
        if (v !== undefined) cleanParams[k] = v;
      }
    }
    try {
      logEvent(analytics, eventName, cleanParams);
    } catch {
      // Ignore analytics transport or ad-blocker errors
    }
  });
}

export function identifyAnalyticsUser(uid: string | null): void {
  if (typeof window === 'undefined' || !activeMeasurementId) return;
  void initAnalytics().then((analytics) => {
    if (!analytics) return;
    try {
      setUserId(analytics, uid);
    } catch {
      // Ignore
    }
  });
}

export function trackPageView(pageTitle: string, pagePath: string): void {
  trackEvent('page_view', {
    page_title: pageTitle,
    page_location: typeof window !== 'undefined' ? window.location.href : pagePath,
    page_path: pagePath,
  });
}
