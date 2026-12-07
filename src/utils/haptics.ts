/**
 * ONIRO Mobile Haptics (Vibration Cues) Engine
 * Subtle, non-intrusive tactile feedback for mobile browsers supporting navigator.vibrate:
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

  private vibrate(pattern: number | number[]) {
    if (!this.enabled || !this.isSupported()) return;
    try {
      navigator.vibrate(pattern);
    } catch {
      // ignore unsupported or blocked vibration calls
    }
  }

  /** Subtle tactile pulse when peeking at your private card */
  cardPeek() {
    this.vibrate([16, 24, 24]);
  }

  /** Crisp confirmation pulse when locking in a vote or guess */
  voteLock() {
    this.vibrate([22, 28, 38]);
  }

  /** Subtle per-second tick during the final 5 seconds of a countdown */
  countdownTick(secondsLeft: number) {
    if (secondsLeft > 5 || secondsLeft <= 0) return;
    this.vibrate(secondsLeft <= 2 ? 22 : 14);
  }

  /** Brief alert pulse when a timer hits 0 */
  timerExpired() {
    this.vibrate([45, 30, 45]);
  }
}

export const haptics = new HapticsEngine();
