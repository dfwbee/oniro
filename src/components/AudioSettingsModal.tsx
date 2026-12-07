import React, { useEffect, useRef, useState } from 'react';
import {
  Minus,
  Music,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Sliders,
  Smartphone,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { haptics } from '../utils/haptics';
import { afrobeatMusic } from '../utils/music';
import { soundFX } from '../utils/sound';

interface AudioSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSoundMutedChange?: (muted: boolean) => void;
}

export const AudioSettingsModal: React.FC<AudioSettingsModalProps> = ({
  isOpen,
  onClose,
  onSoundMutedChange,
}) => {
  const [musicState, setMusicState] = useState(() => afrobeatMusic.getState());
  const [sfxState, setSfxState] = useState(() => soundFX.getState());
  const [hapticsEnabled, setHapticsEnabled] = useState(() => haptics.isEnabled());
  const [buzzedFeedback, setBuzzedFeedback] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const unsubMusic = afrobeatMusic.subscribe(() => {
      setMusicState(afrobeatMusic.getState());
    });
    const unsubSfx = soundFX.subscribe(() => {
      setSfxState(soundFX.getState());
    });
    const unsubHaptics = haptics.subscribe(() => {
      setHapticsEnabled(haptics.isEnabled());
    });
    return () => {
      unsubMusic();
      unsubSfx();
      unsubHaptics();
    };
  }, []);

  if (!isOpen) return null;

  const musicPct = Math.round((musicState.muted ? 0 : musicState.volume) * 100);
  const sfxPct = Math.round((sfxState.muted ? 0 : sfxState.volume) * 100);

  const handleMusicVolume = (nextVol: number) => {
    afrobeatMusic.setVolume(Math.max(0, Math.min(1, nextVol)));
  };

  const handleSfxVolume = (nextVol: number) => {
    const clamped = Math.max(0, Math.min(1, nextVol));
    soundFX.setVolume(clamped);
    onSoundMutedChange?.(clamped === 0);
  };

  const handleToggleSfxMute = () => {
    const nextMuted = !sfxState.muted;
    soundFX.setMuted(nextMuted);
    onSoundMutedChange?.(nextMuted);
    if (!nextMuted) {
      soundFX.playVoteCast();
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      afrobeatMusic.loadCustomTrack(file);
    }
    e.target.value = '';
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-3xl bg-[#141312] border border-[#2B2825] text-[#F4EBDD] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-5 border-b border-[#2B2825] flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#E26D27]/15 text-[#E26D27] flex items-center justify-center">
              <Sliders className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-xl font-semibold font-display">Audio & Haptics</h2>
              <p className="text-xs text-[#B6ABA0]">
                Control Music, Sound Effects & Mobile Vibration Cues
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] rounded-xl bg-[#0A0A09] border border-[#2B2825] flex items-center justify-center text-[#B6ABA0] hover:text-[#F4EBDD] cursor-pointer"
            aria-label="Close audio settings"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* MUSIC VOLUME CARD */}
          <div className="p-5 rounded-2xl bg-[#0A0A09] border border-[#2B2825] space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#E26D27] flex items-center gap-1.5">
                  <Music className="w-3.5 h-3.5" />
                  <span>Music Volume</span>
                </p>
                <p className="text-sm font-semibold font-display truncate mt-1">
                  {musicState.trackName}
                </p>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  onClick={() => afrobeatMusic.toggle()}
                  className="min-h-[36px] px-3 rounded-xl bg-[#E26D27] text-[#0A0A09] font-semibold text-xs flex items-center gap-1.5 hover:bg-[#F07E38] cursor-pointer"
                >
                  {musicState.isPlaying ? (
                    <>
                      <Pause className="w-3.5 h-3.5 fill-current" />
                      <span>Pause</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>Play</span>
                    </>
                  )}
                </button>
                <button
                  onClick={() => afrobeatMusic.setMuted(!musicState.muted)}
                  className={`min-h-[36px] min-w-[36px] rounded-xl border flex items-center justify-center cursor-pointer transition-colors ${
                    musicState.muted || musicPct === 0
                      ? 'bg-[#141312] border-[#E26D27] text-[#E26D27]'
                      : 'bg-[#141312] border-[#2B2825] text-[#F4EBDD] hover:border-[#E26D27]'
                  }`}
                  aria-label={musicState.muted ? 'Unmute music' : 'Mute music'}
                >
                  {musicState.muted || musicPct === 0 ? (
                    <VolumeX className="w-4 h-4" />
                  ) : (
                    <Volume2 className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => handleMusicVolume((musicState.muted ? 0 : musicState.volume) - 0.1)}
                className="min-h-[36px] min-w-[36px] rounded-lg bg-[#141312] border border-[#2B2825] flex items-center justify-center text-[#F4EBDD] hover:border-[#E26D27] cursor-pointer"
                aria-label="Decrease music volume"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={musicPct}
                onChange={(e) => handleMusicVolume(Number(e.target.value) / 100)}
                aria-label="Music volume slider"
                className="flex-1 accent-[#E26D27] cursor-pointer"
              />
              <button
                type="button"
                onClick={() => handleMusicVolume((musicState.muted ? 0 : musicState.volume) + 0.1)}
                className="min-h-[36px] min-w-[36px] rounded-lg bg-[#141312] border border-[#2B2825] flex items-center justify-center text-[#F4EBDD] hover:border-[#E26D27] cursor-pointer"
                aria-label="Increase music volume"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
              <span className="w-11 text-right font-mono-nums text-xs font-semibold text-[#F4EBDD]">
                {musicPct}%
              </span>
            </div>

            <div className="pt-2 border-t border-[#2B2825] flex items-center justify-between gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="audio/*"
                onChange={handleFileChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="text-xs font-semibold text-[#B6ABA0] hover:text-[#F4EBDD] flex items-center gap-1.5 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5 text-[#E26D27]" />
                <span>Play own audio file</span>
              </button>

              {musicState.isCustomTrack && (
                <button
                  type="button"
                  onClick={() => afrobeatMusic.useBuiltInTrack()}
                  className="text-xs font-semibold text-[#E26D27] hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset Default Music</span>
                </button>
              )}
            </div>
          </div>

          {/* SOUND EFFECTS VOLUME CARD */}
          <div className="p-5 rounded-2xl bg-[#0A0A09] border border-[#2B2825] space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-[#E26D27] flex items-center gap-1.5">
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>Sound Effects Volume</span>
                </p>
                <p className="text-xs text-[#B6ABA0] mt-1">
                  Card reveals, voting ticks, countdown alarms & Pidgin cues
                </p>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    if (sfxState.muted || sfxPct === 0) {
                      handleSfxVolume(0.75);
                    }
                    soundFX.playVoteCast();
                  }}
                  className="min-h-[36px] px-3 rounded-xl bg-[#141312] border border-[#2B2825] text-xs font-semibold text-[#F4EBDD] hover:border-[#E26D27] cursor-pointer"
                >
                  Test
                </button>
                <button
                  type="button"
                  onClick={handleToggleSfxMute}
                  className={`min-h-[36px] min-w-[36px] rounded-xl border flex items-center justify-center cursor-pointer transition-colors ${
                    sfxState.muted || sfxPct === 0
                      ? 'bg-[#141312] border-[#E26D27] text-[#E26D27]'
                      : 'bg-[#141312] border-[#2B2825] text-[#F4EBDD] hover:border-[#E26D27]'
                  }`}
                  aria-label={sfxState.muted ? 'Unmute sound effects' : 'Mute sound effects'}
                >
                  {sfxState.muted || sfxPct === 0 ? (
                    <VolumeX className="w-4 h-4" />
                  ) : (
                    <Volume2 className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => handleSfxVolume((sfxState.muted ? 0 : sfxState.volume) - 0.1)}
                className="min-h-[36px] min-w-[36px] rounded-lg bg-[#141312] border border-[#2B2825] flex items-center justify-center text-[#F4EBDD] hover:border-[#E26D27] cursor-pointer"
                aria-label="Decrease sound effects volume"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={sfxPct}
                onChange={(e) => handleSfxVolume(Number(e.target.value) / 100)}
                aria-label="Sound effects volume slider"
                className="flex-1 accent-[#E26D27] cursor-pointer"
              />
              <button
                type="button"
                onClick={() => handleSfxVolume((sfxState.muted ? 0 : sfxState.volume) + 0.1)}
                className="min-h-[36px] min-w-[36px] rounded-lg bg-[#141312] border border-[#2B2825] flex items-center justify-center text-[#F4EBDD] hover:border-[#E26D27] cursor-pointer"
                aria-label="Increase sound effects volume"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
              <span className="w-11 text-right font-mono-nums text-xs font-semibold text-[#F4EBDD]">
                {sfxPct}%
              </span>
            </div>
          </div>

          {/* MOBILE HAPTICS CARD */}
          <div className="p-5 rounded-2xl bg-[#0A0A09] border border-[#2B2825] flex items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#E26D27] flex items-center gap-1.5">
                <Smartphone className="w-3.5 h-3.5" />
                <span>Haptics & Buzz Cues</span>
              </p>
              <p className="text-xs text-[#B6ABA0] mt-1">
                {haptics.isSupported()
                  ? 'Phone vibration + tactile buzz on card peek, vote lock & final 5s'
                  : 'Tactile buzz sound active (this browser restricts hardware vibration)'}
              </p>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  haptics.testBuzz();
                  setBuzzedFeedback(true);
                  setTimeout(() => setBuzzedFeedback(false), 600);
                }}
                className={`min-h-[36px] px-3 rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${
                  buzzedFeedback
                    ? 'bg-[#E26D27] border-[#E26D27] text-[#0A0A09]'
                    : 'bg-[#141312] border-[#2B2825] text-[#F4EBDD] hover:border-[#E26D27]'
                }`}
              >
                {buzzedFeedback ? 'Buzzed!' : 'Buzz'}
              </button>
              <button
                type="button"
                onClick={() => {
                  const next = !hapticsEnabled;
                  haptics.setEnabled(next);
                  if (next) haptics.testBuzz();
                }}
                className={`min-h-[36px] px-3.5 rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${
                  hapticsEnabled
                    ? 'bg-[#E26D27] border-[#E26D27] text-[#0A0A09]'
                    : 'bg-[#141312] border-[#2B2825] text-[#B6ABA0] hover:border-[#E26D27]'
                }`}
              >
                {hapticsEnabled ? 'On' : 'Off'}
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-full min-h-[48px] rounded-xl bg-[#F4EBDD] text-[#0A0A09] font-semibold text-sm hover:bg-white transition-colors cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
