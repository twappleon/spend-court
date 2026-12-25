const audioCache = new Map<string, HTMLAudioElement>();

function playAsset(path: string, volume = 0.72, muted = false): void {
  if (muted || typeof window === 'undefined' || typeof Audio === 'undefined') return;
  try {
    let base = audioCache.get(path);
    if (!base) {
      base = new Audio(path);
      base.preload = 'auto';
      audioCache.set(path, base);
    }
    const instance = base.cloneNode(true) as HTMLAudioElement;
    instance.volume = volume;
    void instance.play().catch(() => {
      // Autoplay policies may block sound before first user gesture
    });
  } catch {
    // Ignore unsupported audio contexts
  }
}

export function playWoodBlockClack(muted = false): void {
  playAsset('/sfx/wood-clack.wav', 0.8, muted);
}

export function playGavelStamp(muted = false): void {
  playAsset('/sfx/gavel-stamp.wav', 0.75, muted);
}

export function playWheelPegTick(muted = false): void {
  playAsset('/sfx/wheel-tick.wav', 0.55, muted);
}

export function playTempleChime(muted = false): void {
  playAsset('/sfx/miracle-chime.wav', 0.68, muted);
}
