import { soundFX } from './sound';

/**
 * ONIRO Mobile Haptics (Vibration Cues) Engine
 * Tactile feedback via navigator.vibrate on supported Android devices plus
 * subtle Web Audio tactile buzz fallback for iOS Safari & desktop browsers:
 * - Card peek: crisp subtle reveal pulse
 * - Vote lock-in: decisive double pulse
 * - Final 5 seconds countdown: subtle per-second tick
 * - Timer expired: brief alert pulse
 */

type HapticsListener = () => void;

const STORAGE_KEY = 'oniro_haptics_enabled';

class HapticsEngine {
  private enabled: boolean = true;
  private listeners = new Set<HapticsListener>();

  constructor() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === 'false') {
        this.enabled = false;
      }
    } catch {
      // ignore storage errors
    }
  }

  subscribe(fn: HapticsListener): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit() {
    for (const fn of this.listeners) fn();
  }

  isSupported(): boolean {
    return typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  setEnabled(next: boolean) {
    this.enabled = next;
    try {
      localStorage.setItem(STORAGE_KEY, String(next));
    } catch {
      // ignore
    }
    this.emit();
  }

  private vibrate(pattern: number | number[], fallbackKind: 'peek' | 'lock' | 'tick' | 'expired') {
    if (!this.enabled) return;
    let didVibrate = false;
    if (this.isSupported()) {
      try {
        didVibrate = Boolean(navigator.vibrate(pattern));
      } catch {
        didVibrate = false;
      }
    }
    if (!didVibrate) {
      soundFX.playHapticBuzz(fallbackKind, false);
    }
  }

  /** Explicit test cue triggered from Audio & Haptics Settings */
  testBuzz() {
    if (!this.enabled) this.setEnabled(true);
    if (this.isSupported()) {
      try {
        navigator.vibrate([25, 30, 45]);
      } catch {
        // ignore
      }
    }
    soundFX.unlockAudio();
    soundFX.playHapticBuzz('lock', true);
  }

  /** Subtle tactile pulse when peeking at your private card */
  cardPeek() {
    this.vibrate([16, 24, 24], 'peek');
  }

  /** Crisp confirmation pulse when locking in a vote or guess */
  voteLock() {
    this.vibrate([22, 28, 38], 'lock');
  }

  /** Subtle per-second tick during the final 5 seconds of a countdown */
  countdownTick(secondsLeft: number) {
    if (secondsLeft > 5 || secondsLeft <= 0) return;
    this.vibrate(secondsLeft <= 2 ? 22 : 14, 'tick');
  }

  /** Brief alert pulse when a timer hits 0 */
  timerExpired() {
    this.vibrate([45, 30, 45], 'expired');
  }
}

export const haptics = new HapticsEngine();
