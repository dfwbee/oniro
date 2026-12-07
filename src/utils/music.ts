/**
 * ONIRO Party Soundtrack Engine
 * Background Afrobeat instrumental loop with Web Audio synth fallback
 * and custom track upload support.
 */

export const DEFAULT_INSTRUMENTAL_SRC =
  '/assets/aistudio/Fela_Kuti_-_Water_no_get_enemy_01d14eef.m4a';
export const DEFAULT_LOOP_END_SECONDS = 265; // Loop instrumental section cleanly at 4:25
const DEFAULT_TRACK_LABEL = 'Background Soundtrack';

type Listener = () => void;

class AfrobeatMusicEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private isPlayingState = false;
  private volume = 0.55;
  private muted = false;
  private pausedByBackground = false;
  private awaitingGesture = false;
  private gestureListenersBound = false;
  private synthTimerId: number | null = null;
  private nextNoteTime = 0;
  private currentStep = 0;

  private audioEl: HTMLAudioElement | null = null;
  private loopWatcherId: number | null = null;
  private customObjectUrl: string | null = null;
  private useSynthFallback = false;

  private trackName = DEFAULT_TRACK_LABEL;
  private isCustomTrack = false;
  private currentTime = 0;

  private listeners = new Set<Listener>();

  constructor() {
    try {
      const savedVol = localStorage.getItem('oniro_music_volume');
      if (savedVol !== null) {
        const parsed = Number(savedVol);
        if (!Number.isNaN(parsed)) {
          this.volume = Math.max(0, Math.min(1, parsed));
        }
      }
      const savedMuted = localStorage.getItem('oniro_music_muted');
      if (savedMuted === 'true') {
        this.muted = true;
      }
      // Clean up legacy pause flag so mute alone controls music silencing
      localStorage.removeItem('oniro_music_paused');
    } catch {
      // ignore storage errors
    }
    this.bindVisibility();
  }

  // Stop the music when the player leaves the app, and bring it back when they return.
  private bindVisibility() {
    if (typeof document === 'undefined' || typeof window === 'undefined') return;
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.suspendForBackground();
      else this.resumeFromBackground();
    });
    window.addEventListener('pagehide', () => this.suspendForBackground());
    window.addEventListener('pageshow', () => this.resumeFromBackground());
  }

  private suspendForBackground() {
    if (!this.isPlayingState) return;
    this.pausedByBackground = true;
    this.stopPlaybackInternal();
    this.emit();
  }

  private resumeFromBackground() {
    if (!this.pausedByBackground) return;
    this.pausedByBackground = false;
    if (this.muted || this.volume === 0) return;
    this.play();
  }

  subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit() {
    for (const fn of this.listeners) fn();
  }

  getState() {
    return {
      isPlaying: this.isPlayingState,
      volume: this.volume,
      muted: this.muted,
      awaitingGesture: this.awaitingGesture,
      trackName: this.trackName,
      isCustomTrack: this.isCustomTrack,
      currentTime: this.currentTime,
      loopEndSeconds: this.isCustomTrack ? 0 : DEFAULT_LOOP_END_SECONDS,
    };
  }

  private bindGestureUnlock() {
    if (typeof window === 'undefined' || this.gestureListenersBound) return;
    this.gestureListenersBound = true;

    const unlock = () => {
      if (this.muted || this.volume === 0) {
        this.unbindGestureUnlock(unlock);
        return;
      }
      if (!this.isPlayingState || this.awaitingGesture) {
        this.play();
      }
      if (this.isPlayingState && !this.awaitingGesture) {
        this.unbindGestureUnlock(unlock);
      }
    };

    (this as unknown as { _unlockFn?: () => void })._unlockFn = unlock;
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('touchstart', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
    window.addEventListener('click', unlock, { passive: true });
  }

  private unbindGestureUnlock(fn?: () => void) {
    if (typeof window === 'undefined' || !this.gestureListenersBound) return;
    const unlock =
      fn || (this as unknown as { _unlockFn?: () => void })._unlockFn;
    if (unlock) {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('touchstart', unlock);
      window.removeEventListener('keydown', unlock);
      window.removeEventListener('click', unlock);
    }
    this.gestureListenersBound = false;
  }

  autoStart() {
    if (typeof window === 'undefined' || this.muted || this.volume === 0) return;
    this.ensureAudioElement();
    this.play();
  }

  private ensureAudioElement(): HTMLAudioElement | null {
    if (typeof window === 'undefined') return null;
    if (!this.audioEl) {
      const audio = new Audio(DEFAULT_INSTRUMENTAL_SRC);
      audio.preload = 'auto';
      audio.autoplay = !this.muted && this.volume > 0;
      audio.muted = this.muted;
      audio.volume = this.muted ? 0 : this.volume;

      audio.addEventListener('timeupdate', () => {
        if (this.muted) return;
        if (!this.isCustomTrack && audio.currentTime >= DEFAULT_LOOP_END_SECONDS) {
          audio.currentTime = 0;
          if (this.isPlayingState && audio.paused) {
            audio.play().catch(() => {});
          }
        }
        this.currentTime = audio.currentTime;
        this.emit();
      });

      audio.addEventListener('playing', () => {
        if (this.muted || this.volume === 0) {
          audio.muted = true;
          audio.volume = 0;
          audio.pause();
          this.isPlayingState = false;
          this.emit();
          return;
        }
        this.isPlayingState = true;
        this.awaitingGesture = false;
        this.unbindGestureUnlock();
        this.startLoopWatcher();
        this.emit();
      });

      audio.addEventListener('ended', () => {
        audio.currentTime = 0;
        if (this.isPlayingState && !this.muted && this.volume > 0) {
          audio.play().catch(() => {});
        }
      });

      audio.addEventListener('error', () => {
        if (!this.isCustomTrack) {
          this.useSynthFallback = false;
          this.isPlayingState = false;
          this.awaitingGesture = false;
          this.trackName = DEFAULT_TRACK_LABEL;
          this.stopLoopWatcher();
          this.emit();
          console.error('Background audio failed to load.');
        }
      });

      this.audioEl = audio;
    }
    return this.audioEl;
  }

  private startLoopWatcher() {
    this.stopLoopWatcher();
    this.loopWatcherId = window.setInterval(() => {
      if (!this.audioEl || !this.isPlayingState || this.muted) return;
      if (!this.isCustomTrack && this.audioEl.currentTime >= DEFAULT_LOOP_END_SECONDS - 0.15) {
        this.audioEl.currentTime = 0;
        if (this.audioEl.paused) {
          this.audioEl.play().catch(() => {});
        }
      }
      this.currentTime = this.audioEl.currentTime;
      this.emit();
    }, 150);
  }

  private stopLoopWatcher() {
    if (this.loopWatcherId !== null) {
      window.clearInterval(this.loopWatcherId);
      this.loopWatcherId = null;
    }
  }

  private stopPlaybackInternal() {
    this.awaitingGesture = false;
    this.unbindGestureUnlock();
    this.isPlayingState = false;
    this.stopLoopWatcher();
    if (this.synthTimerId !== null) {
      window.clearTimeout(this.synthTimerId);
      this.synthTimerId = null;
    }
    if (this.audioEl) {
      this.audioEl.pause();
    }
  }

  private applyGainAndElementMute() {
    const effective = this.muted ? 0 : this.volume;
    if (this.masterGain && this.ctx) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setValueAtTime(effective, now);
    }
    if (this.audioEl) {
      this.audioEl.muted = this.muted || effective === 0;
      this.audioEl.volume = effective;
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      const compressor = this.ctx.createDynamicsCompressor();
      compressor.threshold.value = -16;
      compressor.knee.value = 18;
      compressor.ratio.value = 4;
      compressor.attack.value = 0.005;
      compressor.release.value = 0.2;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.volume;

      compressor.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      const len = this.ctx.sampleRate;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buf;
    }

    if (this.ctx.state === 'suspended' && !this.muted) {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setVolume(val: number) {
    const clamped = Math.max(0, Math.min(1, val));
    this.volume = clamped;
    if (clamped > 0 && this.muted) {
      this.muted = false;
    } else if (clamped === 0) {
      this.muted = true;
    }
    this.applyGainAndElementMute();
    try {
      localStorage.setItem('oniro_music_volume', String(clamped));
      localStorage.setItem('oniro_music_muted', String(this.muted));
    } catch {
      // ignore
    }
    if (this.muted || clamped === 0) {
      this.stopPlaybackInternal();
      this.emit();
    } else if (!this.isPlayingState) {
      this.play();
    } else {
      this.emit();
    }
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    if (!muted && this.volume === 0) {
      this.volume = 0.55;
      try {
        localStorage.setItem('oniro_music_volume', String(this.volume));
      } catch {
        // ignore
      }
    }
    try {
      localStorage.setItem('oniro_music_muted', String(muted));
    } catch {
      // ignore
    }
    this.applyGainAndElementMute();

    if (muted) {
      this.pausedByBackground = false;
      this.stopPlaybackInternal();
      this.emit();
    } else {
      this.play();
    }
  }

  play() {
    if (this.muted || this.volume === 0) {
      this.applyGainAndElementMute();
      this.stopPlaybackInternal();
      this.emit();
      return;
    }

    if (!this.useSynthFallback) {
      const audio = this.ensureAudioElement();
      if (audio) {
        if (!this.isCustomTrack && audio.currentTime >= DEFAULT_LOOP_END_SECONDS) {
          audio.currentTime = 0;
        }
        audio.muted = false;
        audio.volume = this.volume;
        const playPromise = audio.play();
        if (playPromise !== undefined) {
          playPromise
            .then(() => {
              if (this.muted || this.volume === 0) {
                audio.muted = true;
                audio.volume = 0;
                audio.pause();
                this.isPlayingState = false;
                this.emit();
                return;
              }
              this.isPlayingState = true;
              this.awaitingGesture = false;
              this.unbindGestureUnlock();
              this.startLoopWatcher();
              this.emit();
            })
            .catch(() => {
              if (this.muted || this.volume === 0) return;
              // Browser autoplay policy blocked playback before interaction — unlock on first gesture
              this.isPlayingState = false;
              this.awaitingGesture = true;
              this.bindGestureUnlock();
              this.emit();
            });
        } else {
          this.isPlayingState = true;
          this.awaitingGesture = false;
          this.startLoopWatcher();
          this.emit();
        }
        return;
      }
    }

    this.isPlayingState = true;
    this.awaitingGesture = false;
    this.startSynthScheduler();
    this.emit();
  }

  private startSynthScheduler() {
    if (this.muted || this.volume === 0) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (this.synthTimerId !== null) {
      window.clearTimeout(this.synthTimerId);
    }
    this.currentStep = 0;
    this.nextNoteTime = ctx.currentTime + 0.06;
    this.scheduler();
  }

  pause() {
    this.stopPlaybackInternal();
    this.emit();
  }

  toggle() {
    this.setMuted(!this.muted);
  }

  restartInstrumentalLoop() {
    if (this.audioEl) {
      this.audioEl.currentTime = 0;
      this.currentTime = 0;
      this.emit();
    }
  }

  loadCustomTrack(file: File) {
    this.stopPlaybackInternal();

    if (this.customObjectUrl) {
      URL.revokeObjectURL(this.customObjectUrl);
    }
    const url = URL.createObjectURL(file);
    this.customObjectUrl = url;

    const audio = this.ensureAudioElement();
    if (audio) {
      audio.src = url;
      audio.loop = true;
      audio.currentTime = 0;
      audio.muted = this.muted;
      audio.volume = this.muted ? 0 : this.volume;
    }
    this.useSynthFallback = false;
    this.isCustomTrack = true;
    this.currentTime = 0;
    this.trackName = file.name.replace(/\.[^/.]+$/, '');
    if (!this.muted && this.volume > 0) {
      this.play();
    } else {
      this.emit();
    }
  }

  useBuiltInTrack() {
    const wasPlaying = this.isPlayingState;
    this.stopPlaybackInternal();
    if (this.customObjectUrl) {
      URL.revokeObjectURL(this.customObjectUrl);
      this.customObjectUrl = null;
    }
    this.useSynthFallback = false;
    this.isCustomTrack = false;
    this.currentTime = 0;
    this.trackName = DEFAULT_TRACK_LABEL;
    const audio = this.ensureAudioElement();
    if (audio) {
      audio.src = DEFAULT_INSTRUMENTAL_SRC;
      audio.loop = false;
      audio.currentTime = 0;
      audio.muted = this.muted;
      audio.volume = this.muted ? 0 : this.volume;
    }
    if (wasPlaying && !this.muted && this.volume > 0) {
      this.play();
    } else {
      this.emit();
    }
  }

  private getOutputNode(): AudioNode | null {
    return this.masterGain;
  }

  private scheduler = () => {
    if (!this.isPlayingState || !this.ctx || !this.useSynthFallback) return;
    const stepDuration = 60 / 104 / 4;
    const scheduleAheadTime = 0.14;

    while (this.nextNoteTime < this.ctx.currentTime + scheduleAheadTime) {
      this.scheduleStep(this.currentStep, this.nextNoteTime, stepDuration);
      this.nextNoteTime += stepDuration;
      this.currentStep = (this.currentStep + 1) % 64;
    }

    this.synthTimerId = window.setTimeout(this.scheduler, 25);
  };

  private scheduleStep(step: number, time: number, stepDur: number) {
    const stepInBar = step % 16;
    const bar = Math.floor(step / 16);

    if (stepInBar === 0 || stepInBar === 6 || stepInBar === 10 || (bar === 3 && stepInBar === 14)) {
      this.triggerKick(time);
    }

    if (stepInBar === 4 || stepInBar === 12) {
      this.triggerSnare(time, 0.14);
    } else if (stepInBar === 7 || stepInBar === 9 || stepInBar === 15) {
      this.triggerSnare(time, 0.045);
    }

    const shakerAccent =
      stepInBar % 4 === 0 ? 0.042 : stepInBar % 2 === 0 ? 0.024 : 0.015;
    this.triggerShaker(time, shakerAccent);

    if (stepInBar === 0 || stepInBar === 3 || stepInBar === 6 || stepInBar === 10 || stepInBar === 12) {
      const bellFreq = stepInBar === 0 || stepInBar === 10 ? 784 : 1046.5;
      this.triggerAgogo(time, bellFreq);
    }

    const bassPattern: Record<number, { freq: number; dur: number }> = {
      0: { freq: 87.31, dur: stepDur * 2.2 },
      3: { freq: 130.81, dur: stepDur * 1.4 },
      6: { freq: 155.56, dur: stepDur * 1.6 },
      8: { freq: 87.31, dur: stepDur * 1.8 },
      11: { freq: 103.83, dur: stepDur * 1.5 },
      14: { freq: 116.54, dur: stepDur * 1.8 },
    };
    const bassNote = bassPattern[stepInBar];
    if (bassNote) {
      const transpose = bar === 3 && stepInBar >= 11 ? 1.122 : 1;
      this.triggerBass(time, bassNote.freq * transpose, bassNote.dur);
    }

    if (stepInBar === 2 || stepInBar === 7 || stepInBar === 11) {
      const chord =
        bar % 2 === 0
          ? [174.61, 207.65, 261.63, 311.13, 392.0]
          : [146.83, 207.65, 261.63, 349.23, 392.0];
      const dur = stepInBar === 11 ? stepDur * 3.5 : stepDur * 2.2;
      this.triggerElectricPiano(time, chord, dur);
    }
  }

  private triggerKick(time: number) {
    const ctx = this.ctx;
    const out = this.getOutputNode();
    if (!ctx || !out) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(128, time);
    osc.frequency.exponentialRampToValueAtTime(44, time + 0.09);
    gain.gain.setValueAtTime(0.45, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.24);
    osc.connect(gain);
    gain.connect(out);
    osc.start(time);
    osc.stop(time + 0.26);
  }

  private triggerSnare(time: number, level: number) {
    const ctx = this.ctx;
    const out = this.getOutputNode();
    if (!ctx || !out || !this.noiseBuffer) return;
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1850;
    filter.Q.value = 0.8;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(level, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.11);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    noise.start(time);
    noise.stop(time + 0.13);
  }

  private triggerShaker(time: number, level: number) {
    const ctx = this.ctx;
    const out = this.getOutputNode();
    if (!ctx || !out || !this.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 5200;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(level, time);
    gain.gain.exponentialRampToValueAtTime(0.0005, time + 0.055);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    src.start(time);
    src.stop(time + 0.065);
  }

  private triggerAgogo(time: number, freq: number) {
    const ctx = this.ctx;
    const out = this.getOutputNode();
    if (!ctx || !out) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, time);
    gain.gain.setValueAtTime(0.032, time);
    gain.gain.exponentialRampToValueAtTime(0.0005, time + 0.09);
    osc.connect(gain);
    gain.connect(out);
    osc.start(time);
    osc.stop(time + 0.1);
  }

  private triggerBass(time: number, freq: number, dur: number) {
    const ctx = this.ctx;
    const out = this.getOutputNode();
    if (!ctx || !out) return;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, time);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, time);
    filter.frequency.exponentialRampToValueAtTime(180, time + dur);
    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(0.32, time + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  private triggerElectricPiano(time: number, freqs: number[], dur: number) {
    const ctx = this.ctx;
    const out = this.getOutputNode();
    if (!ctx || !out) return;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1450, time);
    filter.frequency.exponentialRampToValueAtTime(680, time + dur);
    const chordGain = ctx.createGain();
    chordGain.gain.setValueAtTime(0.001, time);
    chordGain.gain.linearRampToValueAtTime(0.11, time + 0.02);
    chordGain.gain.exponentialRampToValueAtTime(0.001, time + dur);
    filter.connect(chordGain);
    chordGain.connect(out);
    for (const f of freqs) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, time);
      osc.connect(filter);
      osc.start(time);
      osc.stop(time + dur + 0.03);
    }
  }
}

export const afrobeatMusic = new AfrobeatMusicEngine();