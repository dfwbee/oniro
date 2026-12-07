import Wordmark from './Wordmark';
import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Ban, Check, Copy, Crown, Drum, Eye, Flag, Flame, Globe, Laugh, Link2, Lock, MessageSquare, Mic, MicOff, Pause, PhoneOff, Play, QrCode, RotateCcw, Send, Settings, Share2, Skull, Trophy, UserPlus, UserX, Volume2, VolumeX, X } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import {
  CategoryId,
  CategoryMeta,
  ChatMessage,
  EmojiReactionEvent,
  GamePhase,
  GameSettings,
  Player,
  PlayerCardSecret,
  RoundResult,
} from '../types/game';
import { getVotePickLimit } from '../engine/gameEngine';
import { haptics } from '../utils/haptics';
import { soundFX } from '../utils/sound';
import { CountdownRing } from './CountdownRing';
import { GameSettingsPanel } from './GameSettingsPanel';
import { RoundResultsView } from './RoundResultsView';

export interface ActiveTriviaSnapshot {
  id: string;
  question: string;
  options: string[];
  category: string;
  correctIndex: number | null;
  explanation: string | null;
  answeredPlayerIds: string[];
}

export interface OnlineRoomSnapshot {
  roomCode: string;
  roomName: string;
  visibility: 'private' | 'public';
  hostId: string;
  phase: GamePhase;
  settings: GameSettings;
  players: Player[];
  roundNumber: number;
  clueOrder: string[];
  currentTurnIndex: number;
  votedPlayerIds: string[];
  revoteCandidates: string[] | null;
  caughtPlayerId: string | null;
  caughtPlayerIds?: string[];
  phaseEndsAt: number | null;
  pausedRemainingMs: number | null;
  endedEarlyToVote: boolean;
  lastResult: RoundResult | null;
  activeTrivia?: ActiveTriviaSnapshot | null;
  chatMessages?: ChatMessage[];
  voiceParticipants?: Array<{ playerId: string; muted: boolean }>;
  kickedPlayerIds?: string[];
}

interface OnlineRoomProps {
  room: OnlineRoomSnapshot;
  myPlayerId: string;
  myCard: PlayerCardSecret | null;
  connectionState: 'connected' | 'reconnecting';
  serverClockOffsetMs?: number;
  chatMessages: ChatMessage[];
  reactions: EmojiReactionEvent[];
  incomingRtcSignal: { fromPlayerId: string; signal: Record<string, unknown>; seq: number } | null;
  customCategories: CategoryMeta[];
  favoriteCategories: CategoryId[];
  onToggleFavoriteCategory: (id: CategoryId) => void;
  onOpenWordBank: () => void;
  onOpenSettings: () => void;
  onAddFriend: (displayName: string) => void;
  friendNames: string[];
  onSendAction: (payload: Record<string, unknown>) => void;
  onLeaveRoom: () => void;
}

const REACTIONS: Array<{ key: string; label: string; Icon: React.ComponentType<{ className?: string }> }> = [
  { key: 'laugh', label: 'Laugh', Icon: Laugh },
  { key: 'flame', label: 'Fire', Icon: Flame },
  { key: 'eyes', label: 'Watching', Icon: Eye },
  { key: 'cap', label: 'Cap', Icon: Ban },
  { key: 'skull', label: 'Dead', Icon: Skull },
  { key: 'drum', label: 'Drum roll', Icon: Drum },
];
const reactionIcon = (key: string) => REACTIONS.find((r) => r.key === key)?.Icon;

export const OnlineRoom: React.FC<OnlineRoomProps> = ({
  room,
  myPlayerId,
  myCard,
  connectionState,
  serverClockOffsetMs = 0,
  chatMessages,
  reactions,
  incomingRtcSignal,
  customCategories,
  favoriteCategories,
  onToggleFavoriteCategory,
  onOpenWordBank,
  onOpenSettings,
  onAddFriend,
  friendNames,
  onSendAction,
  onLeaveRoom,
}) => {
  const isHost = room.hostId === myPlayerId;
  const myPlayer = room.players.find((p) => p.id === myPlayerId);
  const isSpectator = Boolean(myPlayer?.isSpectator);

  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [isHoldingCard, setIsHoldingCard] = useState(false);
  const [hasPeekedCard, setHasPeekedCard] = useState(false);
  const [remainingSeconds, setRemainingSeconds] = useState(0);
  const [finalGuess, setFinalGuess] = useState('');
  const [selectedVoteTargets, setSelectedVoteTargets] = useState<string[]>([]);
  const [myTriviaChoice, setMyTriviaChoice] = useState<number | null>(null);
  const [localSound, setLocalSound] = useState(!soundFX.isMuted());

  useEffect(() => {
    return soundFX.subscribe(() => {
      setLocalSound(!soundFX.isMuted());
    });
  }, []);

  // Chat state
  const [chatInput, setChatInput] = useState('');
  const [chatOpenMobile, setChatOpenMobile] = useState(false);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  // Voice Chat (Optional WebRTC Mesh)
  const [voiceActive, setVoiceActive] = useState(false);
  const [voiceMuted, setVoiceMuted] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const peersRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const remoteAudiosRef = useRef<Map<string, HTMLAudioElement>>(new Map());

  const warnedRef = useRef(false);
  const lastPhaseSoundRef = useRef<string>('');
  const lastCountdownHapticRef = useRef<{ phaseKey: string; sec: number } | null>(null);

  useEffect(() => {
    setIsHoldingCard(false);
    setHasPeekedCard(false);
    setFinalGuess('');
    setSelectedVoteTargets([]);
    setMyTriviaChoice(null);
    warnedRef.current = false;
    lastCountdownHapticRef.current = null;
  }, [room.roundNumber, room.phase, room.revoteCandidates]);

  // Phase transition sound cues
  useEffect(() => {
    const key = `${room.roundNumber}-${room.phase}`;
    if (lastPhaseSoundRef.current === key) return;
    lastPhaseSoundRef.current = key;

    if (room.phase === 'VOTING') {
      if (localSound) soundFX.startVotingTick();
    } else {
      soundFX.stopVotingTick();
    }

    if (!localSound) return;
    if (room.phase === 'FINAL_GUESS') {
      soundFX.playVoteCast();
    } else if (room.phase === 'RESULTS' && room.lastResult) {
      if (room.lastResult.winningSide === 'players') {
        soundFX.playVictory();
      } else {
        soundFX.playOniroWins();
      }
    } else if (room.phase === 'TRIVIA_REVEAL' && room.activeTrivia) {
      if (myTriviaChoice !== null && myTriviaChoice === room.activeTrivia.correctIndex) {
        soundFX.playTriviaCorrect();
      } else if (myTriviaChoice !== null) {
        soundFX.playTriviaWrong();
      }
    }
  }, [room.phase, room.roundNumber, room.lastResult, room.activeTrivia, localSound, myTriviaChoice]);

  useEffect(() => {
    return () => {
      soundFX.stopVotingTick();
    };
  }, []);

  const lastSyncTickRef = useRef<number>(0);

  // Countdown sync using server clock offset + authoritative server timer expiry trigger
  useEffect(() => {
    const computeRemaining = () => {
      if (room.pausedRemainingMs !== null) {
        return Math.ceil(room.pausedRemainingMs / 1000);
      }
      if (!room.phaseEndsAt) return 0;
      const serverNow = Date.now() + serverClockOffsetMs;
      return Math.max(0, Math.ceil((room.phaseEndsAt - serverNow) / 1000));
    };

    setRemainingSeconds(computeRemaining());
    const interval = setInterval(() => {
      const rem = computeRemaining();
      setRemainingSeconds(rem);
      const isTimedPhase =
        room.phase === 'CLUE_ROUND' ||
        room.phase === 'DISCUSSION' ||
        room.phase === 'VOTING' ||
        room.phase === 'FINAL_GUESS' ||
        room.phase === 'TRIVIA_QUESTION';

      if (isTimedPhase && room.phaseEndsAt && room.pausedRemainingMs === null) {
        const phaseKey = `${room.roundNumber}-${room.phase}-${room.phaseEndsAt}`;
        if (rem >= 1 && rem <= 5) {
          if (
            !lastCountdownHapticRef.current ||
            lastCountdownHapticRef.current.phaseKey !== phaseKey ||
            lastCountdownHapticRef.current.sec !== rem
          ) {
            lastCountdownHapticRef.current = { phaseKey, sec: rem };
            haptics.countdownTick(rem);
          }
        } else if (rem === 0) {
          if (
            !lastCountdownHapticRef.current ||
            lastCountdownHapticRef.current.phaseKey !== phaseKey ||
            lastCountdownHapticRef.current.sec !== 0
          ) {
            lastCountdownHapticRef.current = { phaseKey, sec: 0 };
            haptics.timerExpired();
          }
        }
      }

      if (
        rem <= 10 &&
        rem > 0 &&
        !warnedRef.current &&
        room.pausedRemainingMs === null &&
        localSound
      ) {
        warnedRef.current = true;
        soundFX.playTimerWarning();
      }
      if (
        rem === 0 &&
        room.phaseEndsAt &&
        room.pausedRemainingMs === null &&
        isTimedPhase
      ) {
        const now = Date.now();
        if (now - lastSyncTickRef.current >= 1500) {
          lastSyncTickRef.current = now;
          onSendAction({ type: 'room:sync_timer' });
        }
      }
    }, 500);

    return () => clearInterval(interval);
  }, [room.phaseEndsAt, room.pausedRemainingMs, room.phase, room.roundNumber, serverClockOffsetMs, localSound, onSendAction]);

  // Auto-scroll chat
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages.length]);

  // Voice Peer Connection Helper
  const cleanupVoice = () => {
    for (const pc of peersRef.current.values()) {
      pc.close();
    }
    peersRef.current.clear();
    for (const audio of remoteAudiosRef.current.values()) {
      audio.srcObject = null;
      audio.remove();
    }
    remoteAudiosRef.current.clear();
    if (localStreamRef.current) {
      for (const t of localStreamRef.current.getTracks()) t.stop();
      localStreamRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      cleanupVoice();
    };
  }, []);

  const createPeerFor = (remoteId: string, initiator: boolean) => {
    const existing = peersRef.current.get(remoteId);
    if (existing) return existing;

    const pc = new RTCPeerConnection({
      iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
    });

    if (localStreamRef.current) {
      for (const track of localStreamRef.current.getTracks()) {
        pc.addTrack(track, localStreamRef.current);
      }
    }

    pc.onicecandidate = (ev) => {
      if (ev.candidate) {
        onSendAction({
          type: 'rtc:signal',
          targetPlayerId: remoteId,
          signal: { kind: 'ice', candidate: ev.candidate },
        });
      }
    };

    pc.ontrack = (ev) => {
      const stream = ev.streams[0];
      if (!stream) return;
      let audio = remoteAudiosRef.current.get(remoteId);
      if (!audio) {
        audio = document.createElement('audio');
        audio.autoplay = true;
        audio.setAttribute('playsinline', 'true');
        document.body.appendChild(audio);
        remoteAudiosRef.current.set(remoteId, audio);
      }
      audio.srcObject = stream;
      audio.play().catch(() => {});
    };

    peersRef.current.set(remoteId, pc);

    if (initiator) {
      pc.createOffer()
        .then((offer) => pc.setLocalDescription(offer).then(() => offer))
        .then((offer) => {
          onSendAction({
            type: 'rtc:signal',
            targetPlayerId: remoteId,
            signal: { kind: 'offer', sdp: offer },
          });
        })
        .catch(() => {});
    }

    return pc;
  };

  // Sync peers when voiceParticipants updates
  useEffect(() => {
    if (!voiceActive) return;
    const remoteIds = (room.voiceParticipants || [])
      .map((v) => v.playerId)
      .filter((id) => id !== myPlayerId);

    for (const rId of remoteIds) {
      if (!peersRef.current.has(rId) && myPlayerId < rId) {
        createPeerFor(rId, true);
      }
    }
    for (const [peerId, pc] of peersRef.current.entries()) {
      if (!remoteIds.includes(peerId)) {
        pc.close();
        peersRef.current.delete(peerId);
        const audio = remoteAudiosRef.current.get(peerId);
        if (audio) {
          audio.srcObject = null;
          audio.remove();
          remoteAudiosRef.current.delete(peerId);
        }
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [voiceActive, room.voiceParticipants, myPlayerId]);

  // Handle incoming WebRTC signaling messages
  useEffect(() => {
    if (!incomingRtcSignal || !voiceActive) return;
    const { fromPlayerId, signal } = incomingRtcSignal;
    const kind = signal.kind as string;
    const pc = createPeerFor(fromPlayerId, false);

    if (kind === 'offer' && signal.sdp) {
      pc.setRemoteDescription(new RTCSessionDescription(signal.sdp as RTCSessionDescriptionInit))
        .then(() => pc.createAnswer())
        .then((ans) => pc.setLocalDescription(ans).then(() => ans))
        .then((ans) => {
          onSendAction({
            type: 'rtc:signal',
            targetPlayerId: fromPlayerId,
            signal: { kind: 'answer', sdp: ans },
          });
        })
        .catch(() => {});
    } else if (kind === 'answer' && signal.sdp) {
      pc.setRemoteDescription(
        new RTCSessionDescription(signal.sdp as RTCSessionDescriptionInit)
      ).catch(() => {});
    } else if (kind === 'ice' && signal.candidate) {
      pc.addIceCandidate(
        new RTCIceCandidate(signal.candidate as RTCIceCandidateInit)
      ).catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [incomingRtcSignal]);

  const handleJoinVoice = async () => {
    setVoiceError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setVoiceError('Voice chat requires a browser with microphone support.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      localStreamRef.current = stream;
      setVoiceActive(true);
      setVoiceMuted(false);
      onSendAction({ type: 'room:voice_join', muted: false });
    } catch {
      setVoiceError('Microphone access was denied or unavailable.');
    }
  };

  const handleLeaveVoice = () => {
    cleanupVoice();
    setVoiceActive(false);
    setVoiceMuted(false);
    onSendAction({ type: 'room:voice_leave' });
  };

  const handleToggleVoiceMute = () => {
    const nextMuted = !voiceMuted;
    setVoiceMuted(nextMuted);
    if (localStreamRef.current) {
      for (const track of localStreamRef.current.getAudioTracks()) {
        track.enabled = !nextMuted;
      }
    }
    onSendAction({ type: 'room:voice_mute', muted: nextMuted });
  };

  const inviteUrl = `${window.location.origin}/?room=${room.roomCode}`;

  const copyRoomCode = () => {
    navigator.clipboard?.writeText(room.roomCode).catch(() => {});
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1800);
  };

  const copyInviteLink = () => {
    navigator.clipboard?.writeText(inviteUrl).catch(() => {});
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 1800);
  };

  const shareRoom = () => {
    if (navigator.share) {
      navigator
        .share({
          title: 'Join my Oniro room',
          text: `Everybody sabi. But who dey lie? Join room ${room.roomCode} on Oniro`,
          url: inviteUrl,
        })
        .catch(() => copyInviteLink());
    } else {
      copyInviteLink();
    }
  };

  const activePlayers = room.players.filter((p) => !p.isSpectator);
  const spectators = room.players.filter((p) => p.isSpectator);
  const hasVoted = room.votedPlayerIds.includes(myPlayerId);
  const eligibleVoteCandidates = activePlayers.filter((p) => {
    if (p.id === myPlayerId) return false;
    if (room.revoteCandidates && !room.revoteCandidates.includes(p.id)) {
      return false;
    }
    return true;
  });
  const baseVotePickLimit = room.revoteCandidates
    ? 1
    : getVotePickLimit(activePlayers.length, room.settings);
  const votePickLimit = Math.min(
    baseVotePickLimit,
    Math.max(1, eligibleVoteCandidates.length)
  );
  const connectedActiveCount = activePlayers.filter(
    (p) => p.isConnected !== false
  ).length;
  const caughtPlayer = activePlayers.find((p) => p.id === room.caughtPlayerId);
  const voiceList = room.voiceParticipants || [];

  const totalTimerForPhase =
    room.phase === 'VOTING'
      ? room.settings.votingTimerSeconds
      : room.phase === 'FINAL_GUESS'
      ? room.settings.finalGuessSeconds || 45
      : room.phase === 'TRIVIA_QUESTION'
      ? room.settings.triviaTimerSeconds || 20
      : room.settings.roundTimerSeconds;

  const holdStart = () => {
    if (!isHoldingCard) {
      if (localSound) soundFX.playCardReveal();
      haptics.cardPeek();
    }
    setIsHoldingCard(true);
    setHasPeekedCard(true);
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = chatInput.trim();
    if (!clean) return;
    onSendAction({ type: 'room:chat', text: clean });
    setChatInput('');
  };

  const handleSendReaction = (emoji: string) => {
    if (localSound) soundFX.playReactionPop();
    onSendAction({ type: 'room:reaction', emoji });
  };

  return (
    <div className="min-h-screen bg-[#0A0A09] text-[#F4EBDD] pb-20 relative overflow-x-hidden">
      {/* Floating Emoji Reactions Overlay */}
      <div className="pointer-events-none fixed bottom-24 left-4 sm:left-8 z-40 flex flex-col gap-2">
        {reactions.map((rx) => (
          <div
            key={rx.id}
            className="px-3 py-1.5 rounded-xl bg-[#141312]/95 border border-[#E26D27] text-sm font-semibold text-[#F4EBDD] shadow-lg flex items-center gap-2"
          >
            <span className="text-[#B6ABA0]">{(() => { const RxIcon = reactionIcon(rx.emoji); return RxIcon ? <RxIcon className="w-5 h-5" /> : rx.emoji; })()}</span>
            <span className="text-xs text-[#E26D27]">{rx.senderName}</span>
          </div>
        ))}
      </div>

      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-[#0A0A09]/90 backdrop-blur-md border-b border-[#2B2825]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <button
            onClick={() => {
              soundFX.stopVotingTick();
              cleanupVoice();
              onSendAction({ type: 'room:leave' });
              onLeaveRoom();
            }}
            className="min-h-[40px] px-3 rounded-lg text-sm text-[#B6ABA0] hover:text-[#F4EBDD] flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Leave</span>
          </button>

          <div className="flex items-center gap-2 text-sm min-w-0">
            <span className="font-display font-semibold text-[#F4EBDD]">
              <Wordmark />
            </span>
            <span className="text-[#2B2825]">·</span>
            <span className="font-mono-nums font-semibold text-[#E26D27]">
              {room.roomCode}
            </span>
            {connectionState === 'reconnecting' && (
              <span className="text-xs text-[#FF7A66] font-semibold">
                Reconnecting...
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setChatOpenMobile((v) => !v)}
              className="lg:hidden min-h-[40px] px-3 rounded-lg bg-[#141312] border border-[#2B2825] text-xs font-semibold text-[#F4EBDD] flex items-center gap-1.5 cursor-pointer"
            >
              <MessageSquare className="w-4 h-4 text-[#E26D27]" />
              <span>Chat</span>
            </button>

            <button
              onClick={() => setQrModalOpen(true)}
              className="min-h-[38px] px-3 rounded-lg bg-[#141312] border border-[#2B2825] text-xs font-semibold text-[#F4EBDD] hover:border-[#E26D27] flex items-center gap-1.5 cursor-pointer"
              aria-label="Show QR code to join room"
            >
              <QrCode className="w-4 h-4 text-[#E26D27]" />
              <span className="hidden sm:inline">QR Join</span>
            </button>

            <button
              onClick={onOpenSettings}
              className="min-h-[38px] px-3 rounded-lg bg-[#141312] border border-[#2B2825] text-xs font-semibold text-[#F4EBDD] hover:border-[#E26D27] flex items-center gap-1.5 cursor-pointer"
              aria-label="Audio settings"
            >
              <Settings className="w-4 h-4 text-[#E26D27]" />
              <span className="hidden sm:inline">Settings</span>
            </button>

            <button
              onClick={() => {
                const next = !localSound;
                soundFX.setMuted(!next);
                setLocalSound(next);
              }}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#B6ABA0] hover:text-[#F4EBDD] cursor-pointer"
              aria-label="Toggle sound"
            >
              {localSound ? (
                <Volume2 className="w-4 h-4 text-[#E26D27]" />
              ) : (
                <VolumeX className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Primary Game Arena Column */}
          <div className="lg:col-span-8 space-y-6">
            {/* LOBBY PHASE */}
            {room.phase === 'LOBBY' && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
                  <div className="md:col-span-6 p-6 rounded-2xl bg-[#141312] border border-[#2B2825]">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-[#E26D27] flex items-center gap-1.5">
                        {room.visibility === 'public' ? (
                          <Globe className="w-3.5 h-3.5" />
                        ) : (
                          <Lock className="w-3.5 h-3.5" />
                        )}
                        <span>
                          {room.visibility === 'public'
                            ? 'Public Matchmaking Room'
                            : 'Private Room Code'}
                        </span>
                      </p>

                      {isHost && (
                        <button
                          onClick={() =>
                            onSendAction({
                              type: 'room:update_visibility',
                              visibility:
                                room.visibility === 'public' ? 'private' : 'public',
                            })
                          }
                          className="text-xs font-semibold text-[#B6ABA0] hover:text-[#E26D27] underline cursor-pointer"
                        >
                          Switch to {room.visibility === 'public' ? 'Private' : 'Public'}
                        </button>
                      )}
                    </div>

                    <div className="mt-3 flex items-center justify-between gap-4">
                      <div className="min-w-0 flex-1 space-y-3">
                        <span className="block text-4xl font-semibold font-mono-nums text-[#F4EBDD]">
                          {room.roomCode}
                        </span>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            onClick={copyRoomCode}
                            className="min-h-[40px] px-3 rounded-xl bg-[#0A0A09] border border-[#2B2825] text-xs font-semibold text-[#F4EBDD] flex items-center gap-1.5 hover:border-[#E26D27] cursor-pointer"
                          >
                            {copiedCode ? (
                              <Check className="w-3.5 h-3.5 text-[#E26D27]" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                            <span>{copiedCode ? 'Copied' : 'Code'}</span>
                          </button>
                          <button
                            onClick={copyInviteLink}
                            className="min-h-[40px] px-3 rounded-xl bg-[#0A0A09] border border-[#2B2825] text-xs font-semibold text-[#F4EBDD] flex items-center gap-1.5 hover:border-[#E26D27] cursor-pointer"
                          >
                            <Link2 className="w-3.5 h-3.5 text-[#E26D27]" />
                            <span>{copiedLink ? 'Link Copied' : 'Invite Link'}</span>
                          </button>
                          <button
                            onClick={shareRoom}
                            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-[#F4EBDD] text-[#0A0A09] hover:bg-white cursor-pointer"
                            aria-label="Share invite"
                          >
                            <Share2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setQrModalOpen(true)}
                        className="shrink-0 flex flex-col items-center gap-1.5 group cursor-pointer"
                        aria-label="Enlarge room QR code"
                      >
                        <div className="p-2 rounded-xl bg-white shadow-md group-hover:scale-[1.03] transition-transform">
                          <QRCodeSVG
                            value={inviteUrl}
                            size={82}
                            level="M"
                            bgColor="#FFFFFF"
                            fgColor="#0A0A09"
                          />
                        </div>
                        <span className="text-[11px] font-semibold text-[#B6ABA0] group-hover:text-[#E26D27]">
                          Tap to enlarge
                        </span>
                      </button>
                    </div>
                  </div>

                  {/* Spectator Toggle & Voice Chat Quick Join */}
                  <div className="md:col-span-6 p-6 rounded-2xl bg-[#141312] border border-[#2B2825] flex flex-col justify-between gap-4">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold font-display">
                          Your Seat
                        </p>
                        <p className="text-xs text-[#B6ABA0]">
                          {isSpectator
                            ? 'Spectator Mode (watching without a card)'
                            : 'Active Player'}
                        </p>
                      </div>
                      <button
                        onClick={() =>
                          onSendAction({ type: 'room:toggle_spectator' })
                        }
                        className="min-h-[40px] px-4 rounded-xl bg-[#0A0A09] border border-[#2B2825] hover:border-[#E26D27] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5 text-[#E26D27]" />
                        <span>
                          {isSpectator ? 'Switch to Player' : 'Watch as Spectator'}
                        </span>
                      </button>
                    </div>

                    <div className="pt-3 border-t border-[#2B2825] flex items-center justify-between gap-3">
                      <span className="text-xs text-[#B6ABA0]">
                        Voice Chat ({voiceList.length} in call)
                      </span>
                      {voiceActive ? (
                        <div className="flex items-center gap-2">
                          <button
                            onClick={handleToggleVoiceMute}
                            className="min-h-[38px] px-3 rounded-xl bg-[#0A0A09] border border-[#2B2825] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                          >
                            {voiceMuted ? (
                              <MicOff className="w-3.5 h-3.5 text-[#FF7A66]" />
                            ) : (
                              <Mic className="w-3.5 h-3.5 text-[#E26D27]" />
                            )}
                            <span>{voiceMuted ? 'Unmute' : 'Mute'}</span>
                          </button>
                          <button
                            onClick={handleLeaveVoice}
                            className="min-h-[38px] px-3 rounded-xl bg-[#2D140E] text-[#FF7A66] text-xs font-semibold flex items-center gap-1 cursor-pointer"
                          >
                            <PhoneOff className="w-3.5 h-3.5" />
                            <span>Leave</span>
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={handleJoinVoice}
                          className="min-h-[38px] px-4 rounded-xl bg-[#F4EBDD] text-[#0A0A09] text-xs font-semibold flex items-center gap-1.5 hover:bg-white cursor-pointer"
                        >
                          <Mic className="w-3.5 h-3.5" />
                          <span>Join Voice</span>
                        </button>
                      )}
                    </div>
                    {voiceError && (
                      <p className="text-xs text-[#FF7A66]">{voiceError}</p>
                    )}
                  </div>
                </div>

                {/* Players & Spectators List */}
                <div className="p-5 sm:p-6 rounded-2xl bg-[#141312] border border-[#2B2825]">
                  <div className="flex items-center justify-between mb-3">
                    <h2 className="text-lg font-semibold font-display">
                      Players ({activePlayers.length})
                      {spectators.length > 0 && ` · Spectators (${spectators.length})`}
                    </h2>
                  </div>

                  <div className="divide-y divide-[#2B2825] rounded-xl bg-[#0A0A09] border border-[#2B2825]">
                    {room.players.map((p) => {
                      const isFriend = friendNames.some(
                        (f) => f.toLowerCase() === p.displayName.toLowerCase()
                      );
                      return (
                        <div
                          key={p.id}
                          className="flex items-center justify-between gap-3 px-4 py-3"
                        >
                          <div className="min-w-0">
                            <p className="font-semibold text-sm text-[#F4EBDD] truncate">
                              {p.displayName}
                              {p.id === myPlayerId && (
                                <span className="ml-1.5 text-xs text-[#E26D27]">
                                  (You)
                                </span>
                              )}
                            </p>
                            <p className="text-xs text-[#B6ABA0]">
                              {p.isHost
                                ? 'Host'
                                : p.isSpectator
                                ? 'Spectator'
                                : 'Player'}{' '}
                              ·{' '}
                              <span
                                className={
                                  p.isConnected !== false
                                    ? 'text-[#F4EBDD]'
                                    : 'text-[#FF7A66]'
                                }
                              >
                                {p.isConnected !== false ? 'Online' : 'Reconnecting'}
                              </span>
                            </p>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            {p.id !== myPlayerId && !isFriend && (
                              <button
                                onClick={() => onAddFriend(p.displayName)}
                                title={`Add ${p.displayName} to Friends`}
                                className="min-h-[34px] px-3 rounded-lg bg-[#141312] border border-[#2B2825] text-xs text-[#B6ABA0] hover:text-[#E26D27] flex items-center gap-1 cursor-pointer"
                              >
                                <UserPlus className="w-3.5 h-3.5" />
                                <span className="hidden sm:inline">Friend</span>
                              </button>
                            )}
                            {isHost && p.id !== room.hostId && (
                              <>
                                <button
                                  onClick={() =>
                                    onSendAction({
                                      type: 'room:transfer_host',
                                      targetPlayerId: p.id,
                                    })
                                  }
                                  title={`Make ${p.displayName} Host`}
                                  className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-[#B6ABA0] hover:text-[#E26D27] hover:bg-[#1E1C1A] cursor-pointer"
                                >
                                  <Crown className="w-4 h-4" />
                                </button>
                                <button
                                  onClick={() =>
                                    onSendAction({
                                      type: 'room:remove_player',
                                      targetPlayerId: p.id,
                                    })
                                  }
                                  className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg text-[#B6ABA0] hover:text-[#FF7A66] hover:bg-[#1E1C1A] cursor-pointer"
                                  aria-label={`Remove ${p.displayName}`}
                                >
                                  <UserX className="w-4 h-4" />
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Host Settings */}
                <div className="p-5 sm:p-6 rounded-2xl bg-[#141312] border border-[#2B2825]">
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="text-xl font-semibold font-display">
                      Room Settings & Rules
                    </h2>
                    {!isHost && (
                      <span className="text-xs text-[#B6ABA0]">
                        Host controls settings
                      </span>
                    )}
                  </div>

                  <GameSettingsPanel
                    settings={room.settings}
                    playerCount={activePlayers.length}
                    disabled={!isHost}
                    customCategories={customCategories}
                    favoriteCategories={favoriteCategories}
                    onToggleFavoriteCategory={onToggleFavoriteCategory}
                    onOpenWordBank={isHost ? onOpenWordBank : undefined}
                    onChange={(next) =>
                      onSendAction({
                        type: 'room:update_settings',
                        settings: next,
                      })
                    }
                  />

                  <div className="mt-8 pt-6 border-t border-[#2B2825]">
                    {isHost ? (
                      <button
                        disabled={
                          room.settings.gameMode === 'na_who_sabi'
                            ? activePlayers.length < 1
                            : activePlayers.length < 3
                        }
                        onClick={() => onSendAction({ type: 'room:start_game' })}
                        className="w-full min-h-12 px-6 py-4 rounded-xl bg-[#E26D27] text-[#0A0A09] font-semibold text-base hover:bg-[#F07E38] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                      >
                        {room.settings.gameMode === 'na_who_sabi'
                          ? `Start Trivia (${activePlayers.length} Players)`
                          : activePlayers.length < 3
                          ? `Need ${3 - activePlayers.length} more active player(s) to start`
                          : `Start Game (${activePlayers.length} Players)`}
                      </button>
                    ) : (
                      <div className="p-4 rounded-xl bg-[#0A0A09] border border-[#2B2825] text-center text-sm text-[#B6ABA0]">
                        Waiting for the host to start the round...
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* NA WHO SABI? ONLINE TRIVIA QUESTION & REVEAL */}
            {(room.phase === 'TRIVIA_QUESTION' || room.phase === 'TRIVIA_REVEAL') &&
              room.activeTrivia && (
                <div className="p-6 sm:p-8 rounded-2xl bg-[#141312] border border-[#2B2825] space-y-6">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <p className="text-xs font-semibold text-[#E26D27]">
                        Na Who Sabi? · Round {room.roundNumber}
                        {room.settings.totalRounds > 0
                          ? `/${room.settings.totalRounds}`
                          : ''}{' '}
                        · {room.activeTrivia.category}
                      </p>
                      <p className="text-xs text-[#B6ABA0] mt-1">
                        {room.activeTrivia.answeredPlayerIds.length} of{' '}
                        {connectedActiveCount} answered
                      </p>
                    </div>
                    {room.phase === 'TRIVIA_QUESTION' && (
                      <CountdownRing
                        remainingSeconds={remainingSeconds}
                        totalSeconds={totalTimerForPhase}
                        compact
                      />
                    )}
                  </div>

                  <h2 className="text-2xl sm:text-3xl font-semibold font-display text-[#F4EBDD]">
                    {room.activeTrivia.question}
                  </h2>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {room.activeTrivia.options.map((opt, idx) => {
                      const isCorrect =
                        room.phase === 'TRIVIA_REVEAL' &&
                        room.activeTrivia?.correctIndex === idx;
                      const isPicked = myTriviaChoice === idx;
                      return (
                        <button
                          key={opt}
                          disabled={
                            isSpectator ||
                            room.phase === 'TRIVIA_REVEAL' ||
                            myTriviaChoice !== null
                          }
                          onClick={() => {
                            haptics.voteLock();
                            setMyTriviaChoice(idx);
                            onSendAction({
                              type: 'room:submit_trivia_answer',
                              optionIndex: idx,
                            });
                          }}
                          className={`min-h-12 px-4 py-4 rounded-xl border text-left font-semibold text-sm flex items-center gap-3 transition-colors cursor-pointer disabled:cursor-default ${
                            isCorrect
                              ? 'bg-[#F4EBDD] border-[#F4EBDD] text-[#0A0A09]'
                              : isPicked
                              ? 'bg-[#E26D27] border-[#E26D27] text-[#0A0A09]'
                              : 'bg-[#0A0A09] border-[#2B2825] text-[#F4EBDD] hover:border-[#E26D27]'
                          }`}
                        >
                          <span className="w-7 h-7 rounded-lg bg-[#141312] text-[#E26D27] text-xs font-mono-nums flex items-center justify-center shrink-0">
                            {String.fromCharCode(65 + idx)}
                          </span>
                          <span>{opt}</span>
                        </button>
                      );
                    })}
                  </div>

                  {room.phase === 'TRIVIA_REVEAL' && (
                    <div className="space-y-4 pt-4 border-t border-[#2B2825]">
                      <div className="p-4 rounded-xl bg-[#0A0A09] border border-[#E26D27]">
                        <p className="text-sm font-semibold text-[#E26D27]">
                          Correct Answer:{' '}
                          {
                            room.activeTrivia.options[
                              room.activeTrivia.correctIndex ?? 0
                            ]
                          }
                        </p>
                        <p className="text-xs text-[#B6ABA0] mt-1">
                          {room.activeTrivia.explanation}
                        </p>
                      </div>

                      <div className="space-y-2">
                        <p className="text-xs font-semibold text-[#B6ABA0] flex items-center gap-1.5">
                          <Trophy className="w-3.5 h-3.5 text-[#E26D27]" />
                          <span>Live Trivia Standings</span>
                        </p>
                        {[...activePlayers]
                          .sort((a, b) => b.score - a.score)
                          .map((p, i) => (
                            <div
                              key={p.id}
                              className="px-4 py-3 rounded-xl bg-[#0A0A09] border border-[#2B2825] flex items-center justify-between text-sm"
                            >
                              <span>
                                #{i + 1} {p.displayName}
                              </span>
                              <span className="font-mono-nums font-semibold text-[#E26D27]">
                                {p.score} pts
                              </span>
                            </div>
                          ))}
                      </div>

                      {isHost && (
                        <div className="flex flex-col sm:flex-row gap-3">
                          <button
                            onClick={() => onSendAction({ type: 'room:play_again' })}
                            className="flex-1 min-h-[48px] px-5 py-3 rounded-xl bg-[#E26D27] text-[#0A0A09] font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
                          >
                            <RotateCcw className="w-4 h-4" />
                            <span>Next Trivia Question</span>
                          </button>
                          <button
                            onClick={() => onSendAction({ type: 'room:back_to_lobby' })}
                            className="min-h-[48px] px-5 py-3 rounded-xl bg-[#0A0A09] border border-[#2B2825] text-sm font-semibold cursor-pointer"
                          >
                            Back to Lobby
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

            {/* ACTIVE DISCUSSION & CLUE PHASE */}
            {(room.phase === 'CLUE_ROUND' || room.phase === 'DISCUSSION') && (
              <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
                {/* Private Hold-to-Reveal Secret Card (or Spectator Card) */}
                <div className="md:col-span-5">
                  {isSpectator ? (
                    <div className="rounded-3xl border border-[#2B2825] bg-[#141312] min-h-[340px] p-6 flex flex-col justify-center items-center text-center">
                      <Eye className="w-8 h-8 text-[#E26D27] mb-3" />
                      <h3 className="text-2xl font-semibold font-display">
                        Spectator Mode
                      </h3>
                      <p className="mt-2 text-xs text-[#B6ABA0] max-w-xs">
                        You are watching Round {room.roundNumber} live. Secret cards are hidden from spectators to keep the table fair.
                      </p>
                    </div>
                  ) : (
                    <div
                      role="button"
                      tabIndex={0}
                      onPointerDown={holdStart}
                      onPointerUp={() => setIsHoldingCard(false)}
                      onPointerLeave={() => setIsHoldingCard(false)}
                      onPointerCancel={() => setIsHoldingCard(false)}
                      onKeyDown={(e) => {
                        if (e.key === ' ' || e.key === 'Enter') {
                          e.preventDefault();
                          holdStart();
                        }
                      }}
                      onKeyUp={(e) => {
                        if (e.key === ' ' || e.key === 'Enter') {
                          setIsHoldingCard(false);
                        }
                      }}
                      onContextMenu={(e) => e.preventDefault()}
                      className={`relative rounded-3xl border overflow-hidden select-none touch-none cursor-pointer transition-transform active:scale-[0.985] min-h-[340px] p-6 flex flex-col justify-between text-center ${
                        !isHoldingCard
                          ? hasPeekedCard
                            ? 'bg-[#141312] border-[#E26D27]'
                            : 'bg-[#141312] border-[#2B2825]'
                          : myCard?.role === 'oniro'
                          ? 'bg-[#E26D27] border-[#F07E38] text-[#0A0A09]'
                          : 'bg-[#F4EBDD] border-[#F4EBDD] text-[#0A0A09]'
                      }`}
                    >
                      {!isHoldingCard ? (
                        <div className="relative z-10 flex flex-col justify-between flex-1">
                          <div>
                            <p className="text-xs font-semibold text-[#E26D27]">
                              {hasPeekedCard
                                ? <span className="inline-flex items-center gap-1"><Check className="w-4 h-4" aria-hidden="true" />Card picked</span>
                                : `Round ${room.roundNumber}`}
                            </p>
                            <h3 className="mt-1.5 text-2xl sm:text-3xl font-semibold font-display text-[#F4EBDD] truncate">
                              {myPlayer?.displayName || 'Your Card'}
                            </h3>
                          </div>

                          <div className="my-auto py-6">
                            <div className="inline-block px-5 py-3 rounded-2xl bg-[#0A0A09] border border-[#E26D27]">
                              <p className="text-sm font-semibold font-display text-[#F4EBDD]">
                                Hold the card to reveal
                              </p>
                            </div>
                          </div>

                          <p className="text-xs text-[#B6ABA0]">
                            Release to hide immediately
                          </p>
                        </div>
                      ) : (
                        <div className="relative z-10 flex flex-col justify-between flex-1">
                          <p className="text-xs font-semibold">
                            {myPlayer?.displayName || 'Your Card'}
                          </p>

                          {myCard?.role === 'oniro' ? (
                            <div className="my-auto py-6">
                              <h3 className="text-3xl font-semibold font-display text-[#0A0A09]">
                                You be Oniro
                              </h3>
                              <p className="mt-2 text-xs font-medium text-[#1D1712]">
                                You no get the word. Listen carefully and bluff!
                              </p>
                              {myCard.hint ? (
                                <div className="mt-5 p-4 rounded-xl bg-[#0A0A09] text-[#F4EBDD]">
                                  <p className="text-xs text-[#B6ABA0]">
                                    Easy Hint
                                  </p>
                                  <p className="text-lg font-semibold font-display text-[#E26D27]">
                                    {myCard.hint}
                                  </p>
                                </div>
                              ) : (
                                <div className="mt-5 p-4 rounded-xl bg-[#0A0A09] text-[#F4EBDD]">
                                  <p className="text-xs text-[#B6ABA0]">
                                    No hint this round — read the room!
                                  </p>
                                </div>
                              )}
                              {myCard.allies && myCard.allies.length > 0 && (
                                <p className="mt-3 text-xs font-semibold text-[#0A0A09]">
                                  Fellow Oniro: {myCard.allies.join(', ')}
                                </p>
                              )}
                            </div>
                          ) : (
                            <div className="my-auto py-6">
                              <p className="text-xs font-semibold text-[#B84F14]">
                                Secret Word
                              </p>
                              <h3 className="mt-1 text-3xl font-semibold font-display text-[#0A0A09]">
                                {myCard?.word}
                              </h3>
                              <p className="mt-3 text-xs text-[#3F3A34]">
                                Keep it tight. Drop clues that prove you sabi without handing the word to the Oniro.
                              </p>
                              {myCard?.specialRoleTitle && (
                                <div className="mt-4 p-3 rounded-xl bg-[#0A0A09] text-[#F4EBDD]">
                                  <p className="text-xs font-semibold text-[#E26D27]">
                                    {myCard.specialRoleTitle}
                                  </p>
                                  <p className="text-xs text-[#B6ABA0] mt-0.5">
                                    {myCard.specialRoleNote}
                                  </p>
                                </div>
                              )}
                            </div>
                          )}

                          <p className="text-xs font-semibold opacity-75">
                            Release to hide card
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Synced Timer, Players & Host Controls */}
                <div className="md:col-span-7 space-y-5">
                  <div className="p-6 rounded-2xl bg-[#141312] border border-[#2B2825] flex flex-col sm:flex-row items-center justify-between gap-6">
                    <div>
                      <p className="text-xs font-semibold text-[#E26D27]">
                        Round {room.roundNumber}
                        {room.settings.totalRounds > 0
                          ? ` of ${room.settings.totalRounds}`
                          : ''}{' '}
                        · Live Table
                      </p>
                      <h2 className="mt-1 text-3xl font-semibold font-display text-[#F4EBDD]">
                        WHO DEY LIE?
                      </h2>
                      <p className="mt-1 text-sm text-[#B6ABA0]">
                        Drop clues in chat, voice call, or in person, then vote out the liar.
                      </p>

                      {isHost && room.settings.roundTimerSeconds > 0 && (
                        <div className="mt-4 flex flex-wrap gap-3">
                          <button
                            onClick={() =>
                              onSendAction({ type: 'room:toggle_pause' })
                            }
                            className="min-h-[42px] px-4 rounded-xl bg-[#0A0A09] border border-[#2B2825] text-sm font-semibold flex items-center gap-2 hover:border-[#E26D27] cursor-pointer"
                          >
                            {room.pausedRemainingMs !== null ? (
                              <Play className="w-4 h-4 text-[#E26D27]" />
                            ) : (
                              <Pause className="w-4 h-4 text-[#E26D27]" />
                            )}
                            <span>
                              {room.pausedRemainingMs !== null ? 'Resume' : 'Pause'}
                            </span>
                          </button>
                        </div>
                      )}
                    </div>

                    <CountdownRing
                      remainingSeconds={remainingSeconds}
                      totalSeconds={totalTimerForPhase}
                      isPaused={room.pausedRemainingMs !== null}
                    />
                  </div>

                  {/* Players at Table */}
                  <div className="p-5 rounded-2xl bg-[#141312] border border-[#2B2825]">
                    <p className="text-xs font-semibold text-[#B6ABA0] mb-3">
                      Active Players ({connectedActiveCount}/{activePlayers.length} online)
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {activePlayers.map((p) => (
                        <div
                          key={p.id}
                          className="px-4 py-2 rounded-xl bg-[#0A0A09] border border-[#2B2825] text-xs font-semibold text-[#F4EBDD]"
                        >
                          {p.displayName}
                          {p.id === myPlayerId && (
                            <span className="ml-1.5 text-[#E26D27]">(You)</span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Host Early End to Voting */}
                  {isHost && (
                    <div className="p-5 rounded-2xl bg-[#141312] border border-[#E26D27] flex flex-col sm:flex-row items-center justify-between gap-4">
                      <div>
                        <p className="font-semibold font-display text-[#F4EBDD]">
                          Ready to vote early?
                        </p>
                        <p className="text-xs text-[#B6ABA0]">
                          End the round timer now and move everyone to Voting.
                        </p>
                      </div>
                      <button
                        onClick={() =>
                          onSendAction({ type: 'room:end_early_to_voting' })
                        }
                        className="w-full sm:w-auto min-h-[48px] px-5 py-3 rounded-xl bg-[#E26D27] text-[#0A0A09] font-semibold text-sm flex items-center justify-center gap-2 hover:bg-[#F07E38] cursor-pointer whitespace-nowrap"
                      >
                        <Flag className="w-4 h-4" />
                        <span>End Game Early → Voting</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ONLINE VOTING PHASE */}
            {room.phase === 'VOTING' && (
              <div className="p-6 sm:p-8 rounded-2xl bg-[#141312] border border-[#2B2825]">
                <div className="flex items-center justify-between gap-4 mb-6">
                  <div>
                    <p className="text-xs font-semibold text-[#E26D27]">
                      {room.revoteCandidates
                        ? 'Tie-break revote'
                        : votePickLimit > 1
                        ? `Multi-Oniro Round · Pick ${votePickLimit} Suspects`
                        : 'Who dey lie?'}
                    </p>
                    <h2 className="text-2xl sm:text-3xl font-semibold font-display text-[#F4EBDD]">
                      {votePickLimit > 1
                        ? 'Pick 2 Suspects'
                        : 'Cast Your Secret Vote'}
                    </h2>
                    <p className="text-xs text-[#B6ABA0] mt-1">
                      {room.votedPlayerIds.length} of {connectedActiveCount} players voted
                      {votePickLimit > 1 && !hasVoted && !isSpectator
                        ? ` · Selected ${selectedVoteTargets.length}/${votePickLimit}`
                        : ''}
                    </p>
                  </div>
                  {room.settings.votingTimerSeconds > 0 && (
                    <CountdownRing
                      remainingSeconds={remainingSeconds}
                      totalSeconds={room.settings.votingTimerSeconds}
                      compact
                    />
                  )}
                </div>

                {isSpectator ? (
                  <div className="p-6 rounded-2xl bg-[#0A0A09] border border-[#2B2825] text-center">
                    <p className="text-sm font-semibold text-[#F4EBDD]">
                      Spectators do not vote. Watching live progress ({room.votedPlayerIds.length}/{connectedActiveCount})...
                    </p>
                  </div>
                ) : hasVoted ? (
                  <div className="p-6 rounded-2xl bg-[#0A0A09] border border-[#E26D27] text-center">
                    <p className="text-lg font-semibold font-display text-[#E26D27]">
                      {votePickLimit > 1 ? 'Both votes locked in' : 'Vote locked in'}
                    </p>
                    <p className="mt-1 text-sm text-[#B6ABA0]">
                      Waiting for the rest of the squad ({room.votedPlayerIds.length}/{connectedActiveCount})...
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="space-y-3">
                      {eligibleVoteCandidates.map((candidate) => {
                        const isPicked = selectedVoteTargets.includes(candidate.id);
                        return (
                          <button
                            key={candidate.id}
                            onClick={() => {
                              if (votePickLimit === 1) {
                                if (localSound) soundFX.playVoteCast();
                                haptics.voteLock();
                                onSendAction({
                                  type: 'room:cast_vote',
                                  targetIds: [candidate.id],
                                });
                                return;
                              }
                              setSelectedVoteTargets((prev) => {
                                if (prev.includes(candidate.id)) {
                                  return prev.filter((id) => id !== candidate.id);
                                }
                                if (prev.length < votePickLimit) {
                                  return [...prev, candidate.id];
                                }
                                return [...prev.slice(1), candidate.id];
                              });
                            }}
                            className={`w-full min-h-12 px-4 py-3 rounded-xl border flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                              isPicked
                                ? 'bg-[#E26D27] border-[#F07E38] text-[#0A0A09]'
                                : 'bg-[#0A0A09] border-[#2B2825] hover:border-[#E26D27] text-[#F4EBDD]'
                            }`}
                          >
                            <span className="font-semibold text-base">
                              {candidate.displayName}
                            </span>
                            <span
                              className={`text-xs font-semibold ${
                                isPicked ? 'text-[#0A0A09]' : 'text-[#E26D27]'
                              }`}
                            >
                              {votePickLimit > 1
                                ? isPicked
                                  ? <span className="inline-flex items-center gap-1"><Check className="w-4 h-4" aria-hidden="true" />Selected</span>
                                  : 'Select'
                                : 'Accuse'}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {votePickLimit > 1 && (
                      <button
                        type="button"
                        disabled={selectedVoteTargets.length < votePickLimit}
                        onClick={() => {
                          if (localSound) soundFX.playVoteCast();
                          haptics.voteLock();
                          onSendAction({
                            type: 'room:cast_vote',
                            targetIds: selectedVoteTargets,
                          });
                        }}
                        className="w-full min-h-12 px-6 py-4 rounded-xl bg-[#F4EBDD] text-[#0A0A09] font-semibold text-base hover:bg-white disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
                      >
                        {selectedVoteTargets.length >= votePickLimit
                          ? `Lock In ${votePickLimit} Votes`
                          : `Pick ${votePickLimit - selectedVoteTargets.length} More Suspect${
                              votePickLimit - selectedVoteTargets.length > 1 ? 's' : ''
                            }`}
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* ONLINE FINAL GUESS (ROLE UNREVEALED WHILE TYPING) */}
            {room.phase === 'FINAL_GUESS' && caughtPlayer && (
              <div className="p-6 sm:p-8 rounded-2xl bg-[#141312] border border-[#E26D27] text-center space-y-4">
                <div className="flex justify-center">
                  <CountdownRing
                    remainingSeconds={remainingSeconds}
                    totalSeconds={room.settings.finalGuessSeconds || 45}
                    compact
                  />
                </div>
                <p className="text-xs font-semibold text-[#E26D27]">
                  Suspect Voted Out
                </p>
                <h2 className="text-3xl font-semibold font-display text-[#F4EBDD]">
                  {caughtPlayer.displayName} — Final Guess
                </h2>

                {room.caughtPlayerId === myPlayerId ? (
                  <>
                    <p className="text-sm text-[#B6ABA0]">
                      You have been voted out! Type the secret word below before the clock runs out.
                    </p>
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        haptics.voteLock();
                        onSendAction({
                          type: 'room:submit_final_guess',
                          guess: finalGuess.trim(),
                        });
                      }}
                      className="mt-4 space-y-3"
                    >
                      <input
                        type="text"
                        autoFocus
                        value={finalGuess}
                        onChange={(e) => setFinalGuess(e.target.value)}
                        placeholder="Type the secret word..."
                        className="w-full px-4 py-4 rounded-xl bg-[#0A0A09] border border-[#E26D27] text-base text-[#F4EBDD]"
                      />
                      <button
                        type="submit"
                        className="w-full min-h-[52px] px-6 py-4 rounded-xl bg-[#E26D27] text-[#0A0A09] font-semibold text-base cursor-pointer"
                      >
                        Submit Word Guess
                      </button>
                    </form>
                  </>
                ) : (
                  <p className="text-sm text-[#B6ABA0]">
                    <strong className="text-[#F4EBDD]">{caughtPlayer.displayName}</strong> was voted out. Waiting for them to type their word guess...
                  </p>
                )}
              </div>
            )}

            {/* ONLINE RESULTS */}
            {room.phase === 'RESULTS' && room.lastResult && (
              <RoundResultsView
                result={room.lastResult}
                players={activePlayers}
                totalRounds={room.settings.totalRounds}
                canControl={isHost}
                onPlayAgain={() => onSendAction({ type: 'room:play_again' })}
                onBackToSetup={() => onSendAction({ type: 'room:back_to_lobby' })}
              />
            )}
          </div>

          {/* Right Social Sidebar: Reactions, Live Chat & Voice Controls */}
          <aside
            className={`lg:col-span-4 space-y-4 ${
              chatOpenMobile ? 'block' : 'hidden lg:block'
            }`}
          >
            {/* Optional Voice Bar during Active Phases */}
            {room.phase !== 'LOBBY' && (
              <div className="p-4 rounded-2xl bg-[#141312] border border-[#2B2825] space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#F4EBDD]">
                    Voice Chat ({voiceList.length} live)
                  </span>
                  {voiceActive ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={handleToggleVoiceMute}
                        className="px-3 py-1.5 rounded-lg bg-[#0A0A09] border border-[#2B2825] text-xs font-semibold flex items-center gap-1 cursor-pointer"
                      >
                        {voiceMuted ? (
                          <MicOff className="w-3.5 h-3.5 text-[#FF7A66]" />
                        ) : (
                          <Mic className="w-3.5 h-3.5 text-[#E26D27]" />
                        )}
                        <span>{voiceMuted ? 'Unmute' : 'Mute'}</span>
                      </button>
                      <button
                        onClick={handleLeaveVoice}
                        className="px-3 py-1.5 rounded-lg bg-[#2D140E] text-[#FF7A66] text-xs font-semibold cursor-pointer"
                      >
                        Leave
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={handleJoinVoice}
                      className="px-3 py-1.5 rounded-lg bg-[#E26D27] text-[#0A0A09] text-xs font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <Mic className="w-3.5 h-3.5" />
                      <span>Join Mic</span>
                    </button>
                  )}
                </div>
                {voiceError && (
                  <p className="text-xs text-[#FF7A66]">{voiceError}</p>
                )}
              </div>
            )}

            {/* Emoji Reactions Strip */}
            <div className="p-4 rounded-2xl bg-[#141312] border border-[#2B2825]">
              <p className="text-xs font-semibold text-[#B6ABA0] mb-2">
                Quick Reactions
              </p>
              <div className="grid grid-cols-6 gap-1.5">
                {REACTIONS.map(({ key, label, Icon }) => (
                  <button
                    key={key}
                    type="button"
                    aria-label={label}
                    onClick={() => handleSendReaction(key)}
                    className="min-h-[40px] rounded-xl bg-[#0A0A09] border border-[#2B2825] hover:border-[#E26D27] text-lg flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
                  >
                    <Icon className="w-5 h-5 text-[#B6ABA0]" />
                  </button>
                ))}
              </div>
            </div>

            {/* Live Table Chat */}
            <div className="rounded-2xl bg-[#141312] border border-[#2B2825] flex flex-col h-[420px]">
              <div className="px-4 py-3 border-b border-[#2B2825] flex items-center justify-between">
                <span className="text-sm font-semibold font-display flex items-center gap-2">
                  <MessageSquare className="w-4 h-4 text-[#E26D27]" />
                  <span>Room Chat</span>
                </span>
                <span className="text-xs text-[#B6ABA0] font-mono-nums">
                  {room.players.length} in room
                </span>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {chatMessages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`text-xs leading-relaxed ${
                      msg.isSystem
                        ? 'text-[#E26D27] '
                        : 'p-3 rounded-xl bg-[#0A0A09] border border-[#2B2825]'
                    }`}
                  >
                    {!msg.isSystem && (
                      <span className="font-semibold text-[#E26D27] mr-1.5">
                        {msg.senderName}:
                      </span>
                    )}
                    <span className={msg.isSystem ? '' : 'text-[#F4EBDD]'}>
                      {msg.text}
                    </span>
                  </div>
                ))}
                <div ref={chatEndRef} />
              </div>

              <form
                onSubmit={handleSendChat}
                className="p-3 border-t border-[#2B2825] flex items-center gap-2"
              >
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  maxLength={240}
                  placeholder="Drop a message or clue..."
                  className="flex-1 px-3 py-3 rounded-xl bg-[#0A0A09] border border-[#2B2825] text-xs text-[#F4EBDD] placeholder:text-[#787166] focus:outline-none focus:border-[#E26D27]"
                />
                <button
                  type="submit"
                  aria-label="Send chat message"
                  className="min-h-[38px] min-w-[38px] rounded-xl bg-[#E26D27] text-[#0A0A09] flex items-center justify-center hover:bg-[#F07E38] cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </div>
          </aside>
        </div>
      </main>

      {/* Enlarged QR Code Room Join Modal */}
      {qrModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setQrModalOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-3xl bg-[#141312] border border-[#2B2825] text-[#F4EBDD] shadow-2xl p-6 text-center space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-left">
                <div className="w-9 h-9 rounded-xl bg-[#E26D27]/15 text-[#E26D27] flex items-center justify-center shrink-0">
                  <QrCode className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold font-display">
                    Scan to Join Room
                  </h2>
                  <p className="text-xs text-[#B6ABA0]">
                    Point a friend&apos;s camera here
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setQrModalOpen(false)}
                className="min-h-[38px] min-w-[38px] rounded-xl bg-[#0A0A09] border border-[#2B2825] flex items-center justify-center text-[#B6ABA0] hover:text-[#F4EBDD] cursor-pointer"
                aria-label="Close QR code"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="inline-block p-4 rounded-2xl bg-white shadow-xl">
              <QRCodeSVG
                value={inviteUrl}
                size={220}
                level="M"
                bgColor="#FFFFFF"
                fgColor="#0A0A09"
              />
            </div>

            <div className="p-3.5 rounded-2xl bg-[#0A0A09] border border-[#2B2825]">
              <p className="text-xs text-[#B6ABA0]">Room Code</p>
              <p className="mt-0.5 text-3xl font-semibold font-mono-nums tracking-wider text-[#E26D27]">
                {room.roomCode}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={copyInviteLink}
                className="min-h-[44px] px-3 rounded-xl bg-[#0A0A09] border border-[#2B2825] text-xs font-semibold text-[#F4EBDD] flex items-center justify-center gap-1.5 hover:border-[#E26D27] cursor-pointer"
              >
                {copiedLink ? (
                  <Check className="w-3.5 h-3.5 text-[#E26D27]" />
                ) : (
                  <Link2 className="w-3.5 h-3.5 text-[#E26D27]" />
                )}
                <span>{copiedLink ? 'Link Copied' : 'Copy Link'}</span>
              </button>
              <button
                type="button"
                onClick={shareRoom}
                className="min-h-[44px] px-3 rounded-xl bg-[#E26D27] text-[#0A0A09] text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-[#F07E38] cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>Share</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
