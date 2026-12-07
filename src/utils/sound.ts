/**
 * ONIRO Personality Sound & Pidgin Voice Cue Engine
 * - Card reveal: dramatic suspense sound
 * - New player: soft two-note chime
 * - Timer ending: alarm
 * - Voting: suspenseful ticking
 * - Oniro caught: "YOU DON CAST!"
 * - Oniro wins: "YOU NO FIT CATCH ME!"
 * - Normal players win: celebratory Nigerian party sound
 */

type SoundListener = () => void;

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted: boolean = false;
  private volume: number = 0.8;
  private votingTickTimer: number | null = null;
  private audioUnlocked: boolean = false;
  private listeners = new Set<SoundListener>();

  constructor() {
    try {
      const savedMuted = localStorage.getItem('oniro_muted');
      if (savedMuted === 'true') this.muted = true;
      const savedVol = localStorage.getItem('oniro_sfx_volume');
      if (savedVol !== null) {
        const parsed = Number(savedVol);
        if (!Number.isNaN(parsed)) {
          this.volume = Math.max(0, Math.min(1, parsed));
        }
      }
    } catch {
      // ignore storage errors
    }

    if (typeof window !== 'undefined') {
      const unlockOnGesture = () => {
        this.unlockAudio();
      };
      window.addEventListener('pointerdown', unlockOnGesture, { passive: true });
      window.addEventListener('touchstart', unlockOnGesture, { passive: true });
      window.addEventListener('keydown', unlockOnGesture, { passive: true });
    }
  }

  unlockAudio() {
    if (typeof window === 'undefined') return;
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext })
            .webkitAudioContext;
        if (AudioCtx) {
          this.ctx = new AudioCtx();
        }
      }
      if (!this.ctx) return;
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      if (!this.audioUnlocked) {
        const buffer = this.ctx.createBuffer(1, 1, 22050);
        const source = this.ctx.createBufferSource();
        source.buffer = buffer;
        source.connect(this.ctx.destination);
        source.start(0);
        this.audioUnlocked = true;
      }
    } catch {
      // ignore unlock errors
    }
  }

  subscribe(fn: SoundListener): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit() {
    for (const fn of this.listeners) fn();
  }

  getState() {
    return {
      muted: this.muted,
      volume: this.volume,
    };
  }

  getVolume(): number {
    return this.volume;
  }

  setVolume(val: number) {
    const clamped = Math.max(0, Math.min(1, val));
    this.volume = clamped;
    if (clamped > 0 && this.muted) {
      this.muted = false;
    } else if (clamped === 0) {
      this.muted = true;
      this.stopVotingTick();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    }
    try {
      localStorage.setItem('oniro_sfx_volume', String(clamped));
      localStorage.setItem('oniro_muted', String(this.muted));
    } catch {
      // ignore
    }
    this.emit();
  }

  private getContext(force = false): AudioContext | null {
    if ((!force && (this.muted || this.volume <= 0)) || typeof window === 'undefined') {
      return null;
    }
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    if (!muted && this.volume === 0) {
      this.volume = 0.7;
      try {
        localStorage.setItem('oniro_sfx_volume', String(this.volume));
      } catch {
        // ignore
      }
    }
    if (muted) {
      this.stopVotingTick();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    }
    try {
      localStorage.setItem('oniro_muted', String(muted));
    } catch {
      // ignore
    }
    this.emit();
  }

  isMuted(): boolean {
    return this.muted;
  }

  private speak(phrase: string, pitch = 1.0, rate = 1.04) {
    if (this.muted || this.volume <= 0 || typeof window === 'undefined') return;
    if (!('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(phrase);
      utter.pitch = pitch;
      utter.rate = rate;
      utter.volume = Math.max(0.05, Math.min(1, 0.95 * this.volume));
      const voices = window.speechSynthesis.getVoices();
      const preferred =
        voices.find((v) => /ng|en-GB|en-NG|en-ZA/i.test(v.lang)) ||
        voices.find((v) => /en/i.test(v.lang));
      if (preferred) utter.voice = preferred;
      window.speechSynthesis.speak(utter);
    } catch {
      // ignore speech synthesis errors
    }
  }

  private tone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    gainVal = 0.08,
    delay = 0,
    endFreq?: number,
    force = false
  ) {
    const ctx = this.getContext(force);
    if (!ctx) return;
    const effectiveVol = force ? Math.max(0.55, this.volume) : this.volume;
    const scaledGain = Math.max(0.0005, gainVal * effectiveVol);
    const schedule = () => {
      try {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const startTime = ctx.currentTime + delay;
        osc.type = type;
        osc.frequency.setValueAtTime(freq, startTime);
        if (endFreq !== undefined) {
          osc.frequency.exponentialRampToValueAtTime(
            Math.max(20, endFreq),
            startTime + duration
          );
        }
        gain.gain.setValueAtTime(0.001, startTime);
        gain.gain.exponentialRampToValueAtTime(scaledGain, startTime + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(startTime);
        osc.stop(startTime + duration + 0.03);
      } catch {
        // ignore audio errors
      }
    };
    if (ctx.state === 'suspended') {
      ctx.resume().then(schedule).catch(() => {});
    } else {
      schedule();
    }
  }

  /** Tactile buzz sound for haptic cues (and iOS/desktop browsers without navigator.vibrate) */
  playHapticBuzz(kind: 'peek' | 'lock' | 'tick' | 'expired' = 'lock', force = false) {
    if (kind === 'peek') {
      this.tone(110, 0.055, 'triangle', 0.12, 0, 75, force);
      this.tone(145, 0.055, 'sine', 0.09, 0.065, 90, force);
    } else if (kind === 'tick') {
      this.tone(135, 0.04, 'triangle', 0.09, 0, 88, force);
    } else if (kind === 'expired') {
      this.tone(125, 0.09, 'sawtooth', 0.11, 0, 72, force);
      this.tone(125, 0.09, 'sawtooth', 0.11, 0.12, 65, force);
    } else {
      // 'lock' - distinct double-pulse haptic buzz
      this.tone(118, 0.06, 'sawtooth', 0.11, 0, 78, force);
      this.tone(82, 0.06, 'sine', 0.14, 0, 58, force);
      this.tone(132, 0.08, 'sawtooth', 0.12, 0.085, 76, force);
      this.tone(90, 0.08, 'sine', 0.15, 0.085, 58, force);
    }
  }

  // Card reveal: dramatic suspense sting
  playCardReveal() {
    this.tone(110, 0.35, 'sawtooth', 0.055, 0, 73.42);
    this.tone(246.94, 0.25, 'triangle', 0.075, 0.03);
    this.tone(329.63, 0.28, 'triangle', 0.07, 0.08);
    this.tone(466.16, 0.38, 'sine', 0.06, 0.14); // tritone suspense tension
  }

  // New player cue: a soft two-note chime, no voice
  playHandover() {
    this.tone(392, 0.11, 'triangle', 0.08, 0);
    this.tone(523.25, 0.14, 'triangle', 0.085, 0.08);
  }

  // Timer warning (final 10 seconds)
  playTimerWarning() {
    this.tone(880, 0.09, 'square', 0.05, 0);
    this.tone(880, 0.09, 'square', 0.05, 0.16);
  }

  // Timer ending: urgent alarm
  playTimerExpired() {
    this.tone(920, 0.16, 'sawtooth', 0.08, 0, 680);
    this.tone(920, 0.16, 'sawtooth', 0.08, 0.2, 680);
    this.tone(920, 0.26, 'sawtooth', 0.09, 0.4, 520);
  }

  // Voting: suspenseful ticking
  playVotingTick(urgent = false) {
    if (this.muted) return;
    this.tone(urgent ? 1150 : 880, 0.045, 'triangle', urgent ? 0.065 : 0.04, 0);
    this.tone(urgent ? 640 : 480, 0.035, 'sine', 0.03, 0.02);
  }

  startVotingTick() {
    this.stopVotingTick();
    if (this.muted || typeof window === 'undefined') return;
    this.playVotingTick(false);
    this.votingTickTimer = window.setInterval(() => {
      this.playVotingTick(false);
    }, 1000);
  }

  stopVotingTick() {
    if (this.votingTickTimer !== null) {
      window.clearInterval(this.votingTickTimer);
      this.votingTickTimer = null;
    }
  }

  playVoteCast() {
    this.tone(523.25, 0.09, 'triangle', 0.08, 0);
    this.tone(783.99, 0.12, 'triangle', 0.08, 0.05);
  }

  // Oniro caught: "YOU DON CAST!"
  playOniroCast() {
    this.stopVotingTick();
    this.tone(293.66, 0.16, 'sawtooth', 0.085, 0);
    this.tone(277.18, 0.16, 'sawtooth', 0.085, 0.13);
    this.tone(196.0, 0.36, 'sawtooth', 0.095, 0.26);
    this.speak('You don cast!', 0.92, 1.02);
  }

  // Wrong accusation: "Una no get sharp eye, Oniro don go!"
  playOniroMiss() {
    this.stopVotingTick();
    this.tone(330, 0.14, 'triangle', 0.085, 0, 260);
    this.tone(246.94, 0.22, 'sawtooth', 0.08, 0.14, 185);
    this.speak('Una no get sharp eye!', 0.98, 1.02);
  }

  // Oniro wins: "YOU NO FIT CATCH ME!"
  playOniroWins() {
    this.stopVotingTick();
    this.tone(311.13, 0.12, 'sawtooth', 0.075, 0);
    this.tone(392.0, 0.12, 'sawtooth', 0.075, 0.11);
    this.tone(466.16, 0.14, 'sawtooth', 0.08, 0.22);
    this.tone(622.25, 0.28, 'triangle', 0.09, 0.34);
    this.speak('You no fit catch me!', 1.05, 1.04);
  }

  // Normal players win: celebratory Nigerian party horn + agogo fanfare
  playVictory() {
    this.stopVotingTick();
    // Agogo double-hit + celebratory brass chord
    this.tone(784, 0.08, 'triangle', 0.07, 0);
    this.tone(1046.5, 0.08, 'triangle', 0.07, 0.09);
    this.tone(523.25, 0.16, 'triangle', 0.095, 0.16);
    this.tone(659.25, 0.16, 'triangle', 0.095, 0.25);
    this.tone(783.99, 0.18, 'triangle', 0.095, 0.34);
    this.tone(1046.5, 0.38, 'sawtooth', 0.075, 0.44);
    this.tone(1318.51, 0.38, 'triangle', 0.08, 0.46);
  }

  playTriviaCorrect() {
    this.tone(587.33, 0.1, 'triangle', 0.085, 0);
    this.tone(880, 0.22, 'triangle', 0.09, 0.08);
  }

  playTriviaWrong() {
    this.tone(220, 0.16, 'sawtooth', 0.07, 0);
    this.tone(164.81, 0.25, 'sawtooth', 0.07, 0.14);
  }

  playReactionPop() {
    this.tone(660, 0.06, 'sine', 0.05, 0, 920);
  }
}

export const soundFX = new SoundEngine();