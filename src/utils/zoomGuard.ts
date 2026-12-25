/**
 * Prevents unintended two-finger pinch-zoom, iOS WebKit gesture zoom,
 * rapid double-tap zoom, and trackpad Ctrl+wheel zoom on the PWA shell,
 * while preserving silky-smooth 1-finger scrolling and Blind Review card swipes.
 */
export function installMobileZoomGuard(): () => void {
  const preventGesture = (e: Event) => {
    e.preventDefault();
  };

  const preventMultiTouchStart = (e: TouchEvent) => {
    if (e.touches.length > 1) {
      e.preventDefault();
    }
  };

  const preventMultiTouchMove = (e: TouchEvent) => {
    if (e.touches.length > 1) {
      e.preventDefault();
    }
  };

  let lastTouchEnd = 0;
  const preventDoubleTapZoom = (e: TouchEvent) => {
    const target = e.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT')
    ) {
      return;
    }
    const now = Date.now();
    if (now - lastTouchEnd <= 300) {
      e.preventDefault();
    }
    lastTouchEnd = now;
  };

  const preventCtrlWheelZoom = (e: WheelEvent) => {
    if (e.ctrlKey) {
      e.preventDefault();
    }
  };

  document.addEventListener('gesturestart', preventGesture, { passive: false });
  document.addEventListener('gesturechange', preventGesture, { passive: false });
  document.addEventListener('gestureend', preventGesture, { passive: false });
  document.addEventListener('touchstart', preventMultiTouchStart, { passive: false });
  document.addEventListener('touchmove', preventMultiTouchMove, { passive: false });
  document.addEventListener('touchend', preventDoubleTapZoom, { passive: false });
  window.addEventListener('wheel', preventCtrlWheelZoom, { passive: false });

  return () => {
    document.removeEventListener('gesturestart', preventGesture);
    document.removeEventListener('gesturechange', preventGesture);
    document.removeEventListener('gestureend', preventGesture);
    document.removeEventListener('touchstart', preventMultiTouchStart);
    document.removeEventListener('touchmove', preventMultiTouchMove);
    document.removeEventListener('touchend', preventDoubleTapZoom);
    window.removeEventListener('wheel', preventCtrlWheelZoom);
  };
}
