import Wordmark from './Wordmark';
import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Check,
  Clock,
  Copy,
  Crown,
  Eye,
  Flag,
  Globe,
  Headphones,
  Link2,
  Lock,
  MessageSquare,
  Mic,
  MicOff,
  Pause,
  PhoneOff,
  Play,
  QrCode,
  RotateCcw,
  Send,
  Share2,
  Sliders,
  Sparkles,
  Trophy,
  UserCheck,
  UserPlus,
  UserX,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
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
import { CATEGORIES } from '../data/wordBank';
import { getVotePickLimit, resolveImposterCount } from '../engine/gameEngine';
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
  voiceParticipants?: Array<{ playerId: string; muted: boolean; listenOnly?: boolean }>;
  cardPeekedPlayerIds?: string[];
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
  rtcSignals: Array<{ fromPlayerId: string; signal: Record<string, unknown>; seq: number }>;
  onConsumeRtcSignals: (upToSeq: number) => void;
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

const REACTIONS: Array<{ emoji: string; label: string }> = [
  { emoji: '😂', label: 'Laugh' },
  { emoji: '🔥', label: 'Fire' },
  { emoji: '👀', label: 'Watching' },
  { emoji: '🧢', label: 'Cap' },
  { emoji: '💀', label: 'Dead' },
  { emoji: '🥁', label: 'Drum roll' },
];

const LEGACY_EMOJI_MAP: Record<string, string> = {
  laugh: '😂',
  flame: '🔥',
  eyes: '👀',
  cap: '🧢',
  skull: '💀',
  drum: '🥁',
};

const renderReactionEmoji = (raw: string) => LEGACY_EMOJI_MAP[raw] || raw;

export const OnlineRoom: React.FC<OnlineRoomProps> = ({
  room,
  myPlayerId,
  myCard,
  connectionState,
  serverClockOffsetMs = 0,
  chatMessages,
  reactions,
  rtcSignals,
  onConsumeRtcSignals,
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
  const [qrModalTab, setQrModalTab] = useState<'room' | 'fan'>('room');
  const [rulesModalOpen, setRulesModalOpen] = useState(false);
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
  const [unreadChatCount, setUnreadChatCount] = useState(0);
  const prevChatLenRef = useRef(chatMessages.length);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  // Voice Chat (WebRTC Mesh with Mic + Listen-Only Spectator Support)
  const [voiceActive, setVoiceActive] = useState(false);
  const [voiceListenOnly, setVoiceListenOnly] = useState(false);
  const [voiceMuted, setVoiceMuted] = useState(false);
  const [speakerMuted, setSpeakerMuted] = useState(false);
  const speakerMutedRef = useRef(false);
  const [micLevel, setMicLevel] = useState(0);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [voiceAudioBlocked, setVoiceAudioBlocked] = useState(false);
  const [connectedVoicePeers, setConnectedVoicePeers] = useState(0);
  const localStreamRef = useRef<MediaStream | null>(null);
  const micMonitorRef = useRef<{ ctx: AudioContext; timer: number } | null>(null);
  const peersRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const remoteAudiosRef = useRef<Map<string, HTMLAudioElement>>(new Map());
  const pendingIceRef = useRef<Map<string, RTCIceCandidateInit[]>>(new Map());
  const lastProcessedSeqRef = useRef<number>(0);

  const warnedRef = useRef(false);
  const lastPhaseSoundRef = useRef<string>('');
  const lastCountdownHapticRef = useRef<{ phaseKey: string; sec: number } | null>(null);

  useEffect(() => {
    if (chatOpenMobile) {
      setUnreadChatCount(0);
    } else if (chatMessages.length > prevChatLenRef.current) {
      setUnreadChatCount((c) => c + (chatMessages.length - prevChatLenRef.current));
    }
    prevChatLenRef.current = chatMessages.length;
  }, [chatMessages.length, chatOpenMobile]);

  useEffect(() => {
    setIsHoldingCard(false);
    setHasPeekedCard(false);
    setFinalGuess('');
    setSelectedVoteTargets([]);
    setMyTriviaChoice(null);
    warnedRef.current = false;
    lastCountdownHapticRef.current = null;
  }, [room.roundNumber, room.phase, room.revoteCandidates]);

  // Ensure spectators never hold peeked state or card focus
  useEffect(() => {
    if (isSpectator) {
      setIsHoldingCard(false);
      setHasPeekedCard(false);
    }
  }, [isSpectator]);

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
  const updateConnectedPeerCount = () => {
    let count = 0;
    for (const pc of peersRef.current.values()) {
      if (
        pc.connectionState === 'connected' ||
        pc.iceConnectionState === 'connected' ||
        pc.iceConnectionState === 'completed'
      ) {
        count += 1;
      }
    }
    setConnectedVoicePeers(count);
  };

  const stopMicMonitor = () => {
    if (micMonitorRef.current) {
      window.clearInterval(micMonitorRef.current.timer);
      micMonitorRef.current.ctx.close().catch(() => {});
      micMonitorRef.current = null;
    }
    setMicLevel(0);
  };

  const startMicMonitor = (stream: MediaStream) => {
    stopMicMonitor();
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);
      const timer = window.setInterval(() => {
        analyser.getByteFrequencyData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) sum += data[i];
        const avg = sum / data.length;
        setMicLevel(Math.min(100, Math.round(avg * 2.2)));
      }, 120);
      micMonitorRef.current = { ctx, timer };
    } catch {
      // ignore audio monitor unsupported
    }
  };

  const cleanupVoice = () => {
    stopMicMonitor();
    for (const pc of peersRef.current.values()) {
      pc.close();
    }
    peersRef.current.clear();
    pendingIceRef.current.clear();
    for (const audio of remoteAudiosRef.current.values()) {
      audio.srcObject = null;
      audio.remove();
    }
    remoteAudiosRef.current.clear();
    if (localStreamRef.current) {
      for (const t of localStreamRef.current.getTracks()) t.stop();
      localStreamRef.current = null;
    }
    setConnectedVoicePeers(0);
    setVoiceAudioBlocked(false);
  };

  useEffect(() => {
    return () => {
      cleanupVoice();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const flushPendingIce = async (remoteId: string, pc: RTCPeerConnection) => {
    const queued = pendingIceRef.current.get(remoteId);
    if (!queued || queued.length === 0 || !pc.remoteDescription) return;
    pendingIceRef.current.delete(remoteId);
    for (const cand of queued) {
      try {
        await pc.addIceCandidate(new RTCIceCandidate(cand));
      } catch {
        // ignore invalid/stale ICE candidate
      }
    }
  };

  const createPeerFor = (remoteId: string, initiator: boolean, forceRecreate = false) => {
    const existing = peersRef.current.get(remoteId);
    if (existing) {
      if (
        forceRecreate ||
        existing.connectionState === 'closed' ||
        existing.connectionState === 'failed'
      ) {
        existing.close();
        peersRef.current.delete(remoteId);
      } else {
        return existing;
      }
    }

    const pc = new RTCPeerConnection({
      iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' },
        { urls: 'stun:stun2.l.google.com:19302' },
        { urls: 'stun:stun.cloudflare.com:3478' },
      ],
    });

    if (localStreamRef.current && localStreamRef.current.getAudioTracks().length > 0) {
      for (const track of localStreamRef.current.getAudioTracks()) {
        pc.addTrack(track, localStreamRef.current);
      }
    } else {
      // Listen-only (spectators or listeners without mic) MUST declare a recvonly audio transceiver
      pc.addTransceiver('audio', { direction: 'recvonly' });
    }

    pc.onicecandidate = (ev) => {
      if (ev.candidate) {
        const candidateJson =
          typeof ev.candidate.toJSON === 'function'
            ? ev.candidate.toJSON()
            : {
                candidate: ev.candidate.candidate,
                sdpMid: ev.candidate.sdpMid,
                sdpMLineIndex: ev.candidate.sdpMLineIndex,
              };
        onSendAction({
          type: 'rtc:signal',
          targetPlayerId: remoteId,
          signal: { kind: 'ice', candidate: candidateJson },
        });
      }
    };

    pc.onconnectionstatechange = updateConnectedPeerCount;
    pc.oniceconnectionstatechange = () => {
      updateConnectedPeerCount();
      if (pc.iceConnectionState === 'failed' && initiator) {
        try {
          pc.restartIce?.();
        } catch {
          // ignore
        }
      }
    };

    pc.ontrack = (ev) => {
      const stream = ev.streams[0] || new MediaStream([ev.track]);
      let audio = remoteAudiosRef.current.get(remoteId);
      if (!audio) {
        audio = document.createElement('audio');
        audio.autoplay = true;
        audio.setAttribute('playsinline', 'true');
        audio.volume = 1.0;
        document.body.appendChild(audio);
        remoteAudiosRef.current.set(remoteId, audio);
      }
      audio.muted = speakerMutedRef.current;
      audio.srcObject = stream;
      const playPromise = audio.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          setVoiceAudioBlocked(true);
        });
      }
      updateConnectedPeerCount();
    };

    peersRef.current.set(remoteId, pc);

    if (initiator) {
      pc.createOffer()
        .then((offer) => pc.setLocalDescription(offer).then(() => offer))
        .then((offer) => {
          onSendAction({
            type: 'rtc:signal',
            targetPlayerId: remoteId,
            signal: {
              kind: 'offer',
              sdp: { type: offer.type, sdp: offer.sdp },
            },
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
        pendingIceRef.current.delete(peerId);
        const audio = remoteAudiosRef.current.get(peerId);
        if (audio) {
          audio.srcObject = null;
          audio.remove();
          remoteAudiosRef.current.delete(peerId);
        }
      }
    }
    updateConnectedPeerCount();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [voiceActive, voiceListenOnly, room.voiceParticipants, myPlayerId]);

  // Process every queued WebRTC signaling message in FIFO order
  useEffect(() => {
    if (!voiceActive || rtcSignals.length === 0) return;

    const fresh = rtcSignals.filter((item) => item.seq > lastProcessedSeqRef.current);
    if (fresh.length === 0) return;

    const extractOrigin = (sdpText?: string) =>
      sdpText?.match(/^o=([^\r\n]+)/m)?.[1] || '';

    let maxSeq = lastProcessedSeqRef.current;
    for (const item of fresh) {
      if (item.seq > maxSeq) maxSeq = item.seq;
      const { fromPlayerId, signal } = item;
      const kind = signal.kind as string;

      if (kind === 'hello') {
        if (myPlayerId < fromPlayerId) {
          createPeerFor(fromPlayerId, true, true);
        } else {
          const stale = peersRef.current.get(fromPlayerId);
          if (
            stale &&
            (stale.connectionState === 'closed' || stale.connectionState === 'failed')
          ) {
            stale.close();
            peersRef.current.delete(fromPlayerId);
          }
        }
        continue;
      }

      if (kind === 'offer' && signal.sdp) {
        const sdpDesc = signal.sdp as RTCSessionDescriptionInit;
        const existing = peersRef.current.get(fromPlayerId);
        const oldOrigin = extractOrigin(existing?.remoteDescription?.sdp);
        const newOrigin = extractOrigin(sdpDesc.sdp);
        const shouldRecreate = Boolean(oldOrigin && newOrigin && oldOrigin !== newOrigin);
        const pc = createPeerFor(fromPlayerId, false, shouldRecreate);

        (async () => {
          try {
            if (pc.signalingState !== 'stable') {
              await pc.setLocalDescription({ type: 'rollback' }).catch(() => {});
            }
            await pc.setRemoteDescription(new RTCSessionDescription(sdpDesc));
            await flushPendingIce(fromPlayerId, pc);
            const ans = await pc.createAnswer();
            await pc.setLocalDescription(ans);
            onSendAction({
              type: 'rtc:signal',
              targetPlayerId: fromPlayerId,
              signal: {
                kind: 'answer',
                sdp: { type: ans.type, sdp: ans.sdp },
              },
            });
          } catch {
            // ignore transient negotiation error
          }
        })();
        continue;
      }

      const pc = createPeerFor(fromPlayerId, false);
      if (kind === 'answer' && signal.sdp) {
        const sdpDesc = signal.sdp as RTCSessionDescriptionInit;
        (async () => {
          try {
            if (pc.signalingState === 'have-local-offer') {
              await pc.setRemoteDescription(new RTCSessionDescription(sdpDesc));
              await flushPendingIce(fromPlayerId, pc);
            }
          } catch {
            // ignore transient answer error
          }
        })();
      } else if (kind === 'ice' && signal.candidate) {
        const cand = signal.candidate as RTCIceCandidateInit;
        if (pc.remoteDescription) {
          pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
        } else {
          const list = pendingIceRef.current.get(fromPlayerId) || [];
          list.push(cand);
          pendingIceRef.current.set(fromPlayerId, list);
        }
      }
    }

    lastProcessedSeqRef.current = maxSeq;
    onConsumeRtcSignals(maxSeq);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rtcSignals, voiceActive]);

  const unlockBrowserAudioForVoice = () => {
    soundFX.unlockAudio();
    try {
      const unlock = new Audio(
        'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA'
      );
      unlock.volume = 0.01;
      unlock.play().catch(() => {});
    } catch {
      // ignore
    }
  };

  const handleUnlockRemoteAudio = () => {
    unlockBrowserAudioForVoice();
    setVoiceAudioBlocked(false);
    speakerMutedRef.current = false;
    setSpeakerMuted(false);
    for (const audio of remoteAudiosRef.current.values()) {
      audio.muted = false;
      audio.volume = 1.0;
      audio.play().catch(() => {
        setVoiceAudioBlocked(true);
      });
    }
  };

  const handleToggleSpeakerMute = () => {
    const next = !speakerMuted;
    speakerMutedRef.current = next;
    setSpeakerMuted(next);
    for (const audio of remoteAudiosRef.current.values()) {
      audio.muted = next;
      if (!next) {
        audio.volume = 1.0;
        audio.play().catch(() => setVoiceAudioBlocked(true));
      }
    }
  };

  const sendHelloToVoicePeers = () => {
    const others = (room.voiceParticipants || [])
      .map((v) => v.playerId)
      .filter((id) => id !== myPlayerId);
    for (const targetId of others) {
      onSendAction({
        type: 'rtc:signal',
        targetPlayerId: targetId,
        signal: { kind: 'hello' },
      });
    }
  };

  const handleJoinVoice = async (forceListenOnly = false) => {
    setVoiceError(null);
    unlockBrowserAudioForVoice();
    const shouldListenOnly = forceListenOnly || isSpectator;

    if (voiceActive) {
      cleanupVoice();
    }

    if (shouldListenOnly) {
      setVoiceListenOnly(true);
      setVoiceMuted(true);
      setVoiceActive(true);
      onSendAction({ type: 'room:voice_join', muted: true, listenOnly: true });
      sendHelloToVoicePeers();
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setVoiceError('Microphone unavailable here — use Listen Live instead.');
      return;
    }
    try {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });
      } catch {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      }
      localStreamRef.current = stream;
      startMicMonitor(stream);
      setVoiceListenOnly(false);
      setVoiceActive(true);
      setVoiceMuted(false);
      onSendAction({ type: 'room:voice_join', muted: false, listenOnly: false });
      sendHelloToVoicePeers();
    } catch {
      setVoiceError('Microphone permission denied — tap Listen Live to hear everyone.');
    }
  };

  const handleLeaveVoice = () => {
    cleanupVoice();
    setVoiceActive(false);
    setVoiceListenOnly(false);
    setVoiceMuted(false);
    onSendAction({ type: 'room:voice_leave' });
  };

  const handleToggleVoiceMute = () => {
    if (voiceListenOnly || isSpectator) return;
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
  const myFanInviteUrl = `${window.location.origin}/?room=${room.roomCode}&fan=${myPlayerId}`;
  const activeQrUrl = qrModalTab === 'fan' && !isSpectator ? myFanInviteUrl : inviteUrl;

  const copyRoomCode = () => {
    navigator.clipboard?.writeText(room.roomCode).catch(() => {});
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1800);
  };

  const copyInviteLink = (urlToCopy = inviteUrl) => {
    navigator.clipboard?.writeText(urlToCopy).catch(() => {});
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 1800);
  };

  const shareRoom = (urlToShare = inviteUrl, isFanInvite = false) => {
    const title = isFanInvite
      ? `Watch ${myPlayer?.displayName || 'me'} play Oniro live`
      : 'Join my Oniro room';
    const text = isFanInvite
      ? `Come cheer for ${myPlayer?.displayName || 'me'} live in Oniro room ${room.roomCode}!`
      : `Everybody sabi. But who dey lie? Join room ${room.roomCode} on Oniro`;
    if (navigator.share) {
      navigator
        .share({
          title,
          text,
          url: urlToShare,
        })
        .catch(() => copyInviteLink(urlToShare));
    } else {
      copyInviteLink(urlToShare);
    }
  };

  const activePlayers = room.players.filter((p) => !p.isSpectator);
  const spectators = room.players.filter((p) => p.isSpectator);
  const seatRequests = spectators.filter((p) => p.seatRequested);
  const fanCounts = new Map<string, number>();
  for (const s of spectators) {
    if (s.supportingPlayerId) {
      fanCounts.set(s.supportingPlayerId, (fanCounts.get(s.supportingPlayerId) || 0) + 1);
    }
  }
  const peekedPlayerIds = room.cardPeekedPlayerIds || [];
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
  const connectedPeekedCount = activePlayers.filter(
    (p) => p.isConnected !== false && peekedPlayerIds.includes(p.id)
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
    if (isSpectator) return;
    if (!isHoldingCard) {
      if (localSound) soundFX.playCardReveal();
      haptics.cardPeek();
    }
    if (!hasPeekedCard && room.phase === 'CARD_DISTRIBUTION') {
      onSendAction({ type: 'room:confirm_card_peek' });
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
      {/* Floating Real Emoji Reactions Overlay */}
      <div className="pointer-events-none fixed bottom-24 left-4 sm:left-8 z-40 flex flex-col gap-2">
        {reactions.map((rx) => (
          <div
            key={rx.id}
            className="px-3.5 py-2 rounded-xl bg-[#141312]/95 border border-[#E26D27] text-sm font-semibold text-[#F4EBDD] shadow-lg flex items-center gap-2"
          >
            <span className="text-2xl leading-none">{renderReactionEmoji(rx.emoji)}</span>
            <span className="text-xs text-[#E26D27]">{rx.senderName}</span>
          </div>
        ))}
      </div>

      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-[#0A0A09]/90 backdrop-blur-md border-b border-[#2B2825]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-2 sm:gap-4">
          <button
            onClick={() => {
              soundFX.stopVotingTick();
              cleanupVoice();
              onSendAction({ type: 'room:leave' });
              onLeaveRoom();
            }}
            className="min-h-[40px] px-2.5 sm:px-3 rounded-lg text-sm text-[#B6ABA0] hover:text-[#F4EBDD] flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">Leave</span>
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
              className={`lg:hidden relative min-h-[38px] px-3 rounded-lg border text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                chatOpenMobile
                  ? 'bg-[#E26D27] border-[#E26D27] text-[#0A0A09]'
                  : 'bg-[#141312] border-[#2B2825] text-[#F4EBDD]'
              }`}
            >
              <MessageSquare className="w-4 h-4" />
              <span>Chat</span>
              {unreadChatCount > 0 && !chatOpenMobile && (
                <span className="ml-0.5 px-1.5 py-0.2 rounded-full bg-[#E26D27] text-[#0A0A09] text-[10px] font-mono-nums">
                  {unreadChatCount > 9 ? '9+' : unreadChatCount}
                </span>
              )}
            </button>

            {!isSpectator && (
              <button
                onClick={() => {
                  setQrModalTab('fan');
                  setQrModalOpen(true);
                }}
                className="min-h-[38px] px-2.5 sm:px-3 rounded-lg bg-[#141312] border border-[#E26D27]/60 text-xs font-semibold text-[#E26D27] hover:border-[#E26D27] flex items-center gap-1.5 cursor-pointer"
                aria-label="Show my personal Fan QR code"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">My Fan QR</span>
              </button>
            )}

            <button
              onClick={() => {
                setQrModalTab('room');
                setQrModalOpen(true);
              }}
              className="min-h-[38px] px-2.5 sm:px-3 rounded-lg bg-[#141312] border border-[#2B2825] text-xs font-semibold text-[#F4EBDD] hover:border-[#E26D27] flex items-center gap-1.5 cursor-pointer"
              aria-label="Show QR code to join room"
            >
              <QrCode className="w-4 h-4 text-[#E26D27]" />
              <span className="hidden sm:inline">Room QR</span>
            </button>

            <button
              onClick={onOpenSettings}
              className="min-h-[38px] px-2.5 sm:px-3 rounded-lg bg-[#141312] border border-[#2B2825] text-xs font-semibold text-[#F4EBDD] hover:border-[#E26D27] flex items-center gap-1.5 cursor-pointer"
              aria-label="Audio & haptics settings"
            >
              <Sliders className="w-4 h-4 text-[#E26D27]" />
              <span className="hidden sm:inline">Audio</span>
            </button>

            <button
              onClick={() => {
                const next = !localSound;
                soundFX.setMuted(!next);
                setLocalSound(next);
              }}
              className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-[#B6ABA0] hover:text-[#F4EBDD] cursor-pointer"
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

      <main className="max-w-7xl mx-auto px-4 sm:px-6 pt-5 sm:pt-7 space-y-5">
        {/* Top Control Stack: Spectator Request, Room Settings & Rules, and Voice Room */}
        <div className="space-y-3">
          {/* Spectator Access Control Banner (First thing Spectators see — crystal clear Send Request button) */}
          {isSpectator && (
            <div className="p-4 sm:p-5 rounded-2xl bg-[#1D1510] border-2 border-[#E26D27] flex flex-wrap items-center justify-between gap-3 shadow-lg">
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-semibold text-[#E26D27] flex items-center gap-1.5">
                  <Eye className="w-4 h-4 shrink-0" />
                  <span>
                    You joined as a Spectator
                    {myPlayer?.supportingPlayerName
                      ? ` · Cheering for ${myPlayer.supportingPlayerName}`
                      : ''}
                  </span>
                </p>
                <p className="text-xs text-[#F4EBDD]/85 mt-1">
                  {myPlayer?.queuedAsPlayer
                    ? 'Host accepted you! You will join as an active player starting next round.'
                    : myPlayer?.seatRequested
                    ? 'Request sent! Waiting for the Host to accept you into the game.'
                    : 'Watch live, listen to voice chat & chat below. Want to join as a player?'}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto">
                {isHost ? (
                  <button
                    type="button"
                    onClick={() => onSendAction({ type: 'room:toggle_spectator' })}
                    className="w-full sm:w-auto min-h-[44px] px-5 rounded-xl bg-[#E26D27] text-[#0A0A09] hover:bg-[#F07E38] text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer shadow-md"
                  >
                    <UserCheck className="w-4 h-4" />
                    <span>Switch to Player</span>
                  </button>
                ) : myPlayer?.queuedAsPlayer ? (
                  <span className="w-full sm:w-auto justify-center px-4 py-2.5 rounded-xl bg-[#E26D27]/20 border border-[#E26D27] text-xs font-semibold text-[#E26D27] flex items-center gap-1.5">
                    <UserCheck className="w-4 h-4" />
                    <span>Accepted for Next Round</span>
                  </span>
                ) : myPlayer?.seatRequested ? (
                  <button
                    type="button"
                    onClick={() => onSendAction({ type: 'room:cancel_seat_request' })}
                    className="w-full sm:w-auto min-h-[42px] px-4 rounded-xl bg-[#0A0A09] border border-[#2B2825] hover:border-[#FF7A66] text-xs font-semibold text-[#F4EBDD] cursor-pointer"
                  >
                    Cancel Request
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onSendAction({ type: 'room:request_seat' })}
                    className="w-full sm:w-auto min-h-[44px] px-5 rounded-xl bg-[#E26D27] text-[#0A0A09] hover:bg-[#F07E38] text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer shadow-md"
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>Send Request to Play</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Compact Top Bar for Room Settings & Rules + Voice Room */}
          <div className="p-3.5 sm:p-4 rounded-2xl bg-[#141312] border border-[#2B2825] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                  voiceActive
                    ? 'bg-[#E26D27] text-[#0A0A09]'
                    : 'bg-[#0A0A09] border border-[#2B2825] text-[#E26D27]'
                }`}
              >
                {voiceActive && voiceListenOnly ? (
                  <Headphones className="w-4 h-4" />
                ) : (
                  <Mic className="w-4 h-4" />
                )}
              </div>
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-semibold text-[#F4EBDD] flex items-center gap-2">
                  <span>
                    Voice Room ({voiceList.length} in call
                    {voiceActive && voiceList.length > 1
                      ? ` · ${connectedVoicePeers} connected`
                      : ''}
                    )
                  </span>
                  {voiceActive && !voiceListenOnly && !voiceMuted && (
                    <span className="inline-flex items-end gap-0.5 h-3" aria-hidden="true">
                      <span
                        className="w-1 rounded-full bg-[#E26D27] transition-all"
                        style={{ height: `${Math.max(25, Math.min(100, micLevel))}%` }}
                      />
                      <span
                        className="w-1 rounded-full bg-[#E26D27] transition-all"
                        style={{ height: `${Math.max(35, Math.min(100, micLevel * 0.85 + 15))}%` }}
                      />
                      <span
                        className="w-1 rounded-full bg-[#E26D27] transition-all"
                        style={{ height: `${Math.max(20, Math.min(100, micLevel * 0.65 + 10))}%` }}
                      />
                    </span>
                  )}
                </p>
                <p className="text-[11px] text-[#B6ABA0] truncate">
                  {voiceActive
                    ? voiceListenOnly
                      ? 'Listening live — hear players talk over clues'
                      : voiceMuted
                      ? 'Connected (Mic muted · Speaker active)'
                      : 'Mic live — players & listeners can hear you'
                    : isSpectator
                    ? 'Tap Listen Live to hear the table talk'
                    : 'Join voice chat to talk clues live'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setRulesModalOpen(true)}
                className="min-h-[38px] px-3.5 rounded-xl bg-[#0A0A09] border border-[#2B2825] hover:border-[#E26D27] text-xs font-semibold text-[#F4EBDD] flex items-center gap-1.5 cursor-pointer"
              >
                <BookOpen className="w-3.5 h-3.5 text-[#E26D27]" />
                <span>Room Settings & Rules</span>
              </button>

              {voiceActive ? (
                <>
                  {!voiceListenOnly && !isSpectator && (
                    <button
                      type="button"
                      onClick={handleToggleVoiceMute}
                      className="min-h-[38px] px-3 rounded-xl bg-[#0A0A09] border border-[#2B2825] hover:border-[#E26D27] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                    >
                      {voiceMuted ? (
                        <MicOff className="w-3.5 h-3.5 text-[#FF7A66]" />
                      ) : (
                        <Mic className="w-3.5 h-3.5 text-[#E26D27]" />
                      )}
                      <span>{voiceMuted ? 'Unmute Mic' : 'Mute Mic'}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleToggleSpeakerMute}
                    className={`min-h-[38px] px-3 rounded-xl border text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                      speakerMuted
                        ? 'bg-[#2D140E] border-[#FF7A66]/50 text-[#FF7A66]'
                        : 'bg-[#0A0A09] border-[#2B2825] text-[#F4EBDD] hover:border-[#E26D27]'
                    }`}
                  >
                    {speakerMuted ? (
                      <VolumeX className="w-3.5 h-3.5" />
                    ) : (
                      <Volume2 className="w-3.5 h-3.5 text-[#E26D27]" />
                    )}
                    <span>{speakerMuted ? 'Speaker Off' : 'Speaker On'}</span>
                  </button>

                  {!isSpectator && voiceListenOnly && (
                    <button
                      type="button"
                      onClick={() => handleJoinVoice(false)}
                      className="min-h-[38px] px-3 rounded-xl bg-[#E26D27] text-[#0A0A09] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Mic className="w-3.5 h-3.5" />
                      <span>Turn On Mic</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleLeaveVoice}
                    className="min-h-[38px] px-3 rounded-xl bg-[#2D140E] text-[#FF7A66] text-xs font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <PhoneOff className="w-3.5 h-3.5" />
                    <span>Leave</span>
                  </button>
                </>
              ) : (
                <>
                  {!isSpectator && (
                    <button
                      type="button"
                      onClick={() => handleJoinVoice(false)}
                      className="min-h-[38px] px-4 rounded-xl bg-[#E26D27] text-[#0A0A09] text-xs font-semibold flex items-center gap-1.5 hover:bg-[#F07E38] cursor-pointer"
                    >
                      <Mic className="w-3.5 h-3.5" />
                      <span>Join Voice</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleJoinVoice(true)}
                    className={`min-h-[38px] px-4 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                      isSpectator
                        ? 'bg-[#E26D27] text-[#0A0A09] hover:bg-[#F07E38]'
                        : 'bg-[#0A0A09] border border-[#2B2825] text-[#F4EBDD] hover:border-[#E26D27]'
                    }`}
                  >
                    <Headphones className="w-3.5 h-3.5" />
                    <span>Listen Live</span>
                  </button>
                </>
              )}
            </div>
          </div>

          {voiceAudioBlocked && (
            <button
              type="button"
              onClick={handleUnlockRemoteAudio}
              className="w-full py-2.5 px-4 rounded-xl bg-[#E26D27] text-[#0A0A09] text-xs font-semibold cursor-pointer shadow-lg"
            >
              Tap here to enable speaker playback for voice chat
            </button>
          )}

          {voiceError && (
            <div className="p-3 rounded-xl bg-[#2D140E] border border-[#E26D27]/60 flex flex-wrap items-center justify-between gap-2 text-xs text-[#F4EBDD]">
              <span>{voiceError}</span>
              {!voiceActive && (
                <button
                  type="button"
                  onClick={() => handleJoinVoice(true)}
                  className="px-3 py-1.5 rounded-lg bg-[#E26D27] text-[#0A0A09] font-semibold cursor-pointer"
                >
                  Join Listen-Only
                </button>
              )}
            </div>
          )}

          {/* Host Access Control Approval Banner (Visible to Host across all phases) */}
          {isHost && seatRequests.length > 0 && (
            <div className="p-4 rounded-2xl bg-[#1D1510] border border-[#E26D27] space-y-2.5">
              <p className="text-xs font-semibold text-[#E26D27]">
                Player Seat Requests ({seatRequests.length})
              </p>
              <div className="space-y-2">
                {seatRequests.map((req) => (
                  <div
                    key={req.id}
                    className="px-3.5 py-2.5 rounded-xl bg-[#0A0A09] border border-[#2B2825] flex flex-wrap items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#F4EBDD] truncate">
                        {req.displayName}
                      </p>
                      <p className="text-[11px] text-[#B6ABA0]">
                        {req.supportingPlayerName
                          ? `Fan of ${req.supportingPlayerName}`
                          : 'Wants to join as an active player'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          onSendAction({
                            type: 'room:approve_seat',
                            targetPlayerId: req.id,
                          })
                        }
                        className="min-h-[34px] px-3.5 rounded-lg bg-[#E26D27] text-[#0A0A09] text-xs font-semibold hover:bg-[#F07E38] cursor-pointer"
                      >
                        Accept
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onSendAction({
                            type: 'room:decline_seat',
                            targetPlayerId: req.id,
                          })
                        }
                        className="min-h-[34px] px-3 rounded-lg bg-[#141312] border border-[#2B2825] text-xs font-semibold text-[#B6ABA0] hover:text-[#FF7A66] cursor-pointer"
                      >
                        Decline
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Primary Game Arena Column */}
          <div className="lg:col-span-8 space-y-6 order-2 lg:order-1">
            {/* LOBBY PHASE */}
            {room.phase === 'LOBBY' && (
              <div className="space-y-6">
                <div className={`grid grid-cols-1 ${!isSpectator ? 'md:grid-cols-12' : ''} gap-5`}>
                  <div className={`${!isSpectator ? 'md:col-span-6' : ''} p-6 rounded-2xl bg-[#141312] border border-[#2B2825]`}>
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
                            onClick={() => copyInviteLink(inviteUrl)}
                            className="min-h-[40px] px-3 rounded-xl bg-[#0A0A09] border border-[#2B2825] text-xs font-semibold text-[#F4EBDD] flex items-center gap-1.5 hover:border-[#E26D27] cursor-pointer"
                          >
                            <Link2 className="w-3.5 h-3.5 text-[#E26D27]" />
                            <span>{copiedLink ? 'Link Copied' : 'Invite Link'}</span>
                          </button>
                          <button
                            onClick={() => shareRoom(inviteUrl, false)}
                            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-[#F4EBDD] text-[#0A0A09] hover:bg-white cursor-pointer"
                            aria-label="Share invite"
                          >
                            <Share2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setQrModalTab('room');
                          setQrModalOpen(true);
                        }}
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

                  {/* Seat Control & Personal Fan QR Card (Active Players / Host only — Spectators use the top Send Request banner) */}
                  {!isSpectator && (
                    <div className="md:col-span-6 p-6 rounded-2xl bg-[#141312] border border-[#2B2825] flex flex-col justify-between gap-4">
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <p className="text-sm font-semibold font-display">
                            Your Seat
                          </p>
                          <p className="text-xs text-[#B6ABA0]">
                            Active Player
                          </p>
                        </div>
                        <button
                          onClick={() =>
                            onSendAction({ type: 'room:toggle_spectator' })
                          }
                          className="min-h-[40px] px-4 rounded-xl bg-[#0A0A09] border border-[#2B2825] hover:border-[#E26D27] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5 text-[#E26D27]" />
                          <span>Watch as Spectator</span>
                        </button>
                      </div>

                      <div className="pt-3 border-t border-[#2B2825] flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[#F4EBDD]">
                            Personal Fan QR ({fanCounts.get(myPlayerId) || 0} fans)
                          </p>
                          <p className="text-[11px] text-[#B6ABA0]">
                            Invite fans to cheer you live (they never see cards).
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setQrModalTab('fan');
                            setQrModalOpen(true);
                          }}
                          className="min-h-[38px] px-3.5 rounded-xl bg-[#0A0A09] border border-[#E26D27] text-xs font-semibold text-[#E26D27] hover:bg-[#E26D27] hover:text-[#0A0A09] flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
                        >
                          <QrCode className="w-3.5 h-3.5" />
                          <span>My Fan QR</span>
                        </button>
                      </div>
                    </div>
                  )}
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
                      const fansOfPlayer = fanCounts.get(p.id) || 0;
                      return (
                        <div
                          key={p.id}
                          className="flex items-center justify-between gap-3 px-4 py-3"
                        >
                          <div className="min-w-0">
                            <p className="font-semibold text-sm text-[#F4EBDD] truncate flex flex-wrap items-center gap-1.5">
                              <span>{p.displayName}</span>
                              {p.id === myPlayerId && (
                                <span className="text-xs text-[#E26D27]">(You)</span>
                              )}
                              {!p.isSpectator && fansOfPlayer > 0 && (
                                <span className="text-[11px] px-2 py-0.5 rounded-md bg-[#E26D27]/15 text-[#E26D27]">
                                  {fansOfPlayer} {fansOfPlayer === 1 ? 'fan' : 'fans'}
                                </span>
                              )}
                              {p.isSpectator && p.supportingPlayerName && (
                                <span className="text-[11px] px-2 py-0.5 rounded-md bg-[#1E1C1A] text-[#E26D27]">
                                  Fan of {p.supportingPlayerName}
                                </span>
                              )}
                              {p.isSpectator && p.seatRequested && (
                                <span className="text-[11px] px-2 py-0.5 rounded-md bg-[#E26D27] text-[#0A0A09]">
                                  Requested Seat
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
                            {isHost && p.isSpectator && p.seatRequested && (
                              <button
                                onClick={() =>
                                  onSendAction({
                                    type: 'room:approve_seat',
                                    targetPlayerId: p.id,
                                  })
                                }
                                className="min-h-[34px] px-3 rounded-lg bg-[#E26D27] text-[#0A0A09] text-xs font-semibold hover:bg-[#F07E38] cursor-pointer"
                              >
                                Accept
                              </button>
                            )}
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

                {/* Compact Lobby Action Bar (No giant inline settings wall) */}
                <div className="p-5 sm:p-6 rounded-2xl bg-[#141312] border border-[#2B2825] space-y-4">
                  {isHost ? (
                    <>
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold font-display text-[#F4EBDD]">
                            Ready to Start?
                          </p>
                          <p className="text-xs text-[#B6ABA0] mt-0.5">
                            {room.settings.gameMode === 'classic'
                              ? 'Classic Oniro'
                              : room.settings.gameMode === 'double_wahala'
                              ? 'Double Wahala'
                              : room.settings.gameMode === 'who_be_that'
                              ? 'Who Be That?'
                              : room.settings.gameMode === 'family_wahala'
                              ? 'Family Wahala'
                              : 'Na Who Sabi?'}{' '}
                            ·{' '}
                            {room.settings.roundTimerSeconds > 0
                              ? `${Math.round(room.settings.roundTimerSeconds / 60)}m timer`
                              : 'No timer'}{' '}
                            ·{' '}
                            {room.settings.totalRounds === 0
                              ? 'Endless'
                              : `${room.settings.totalRounds} rounds`}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setRulesModalOpen(true)}
                          className="min-h-[38px] px-3.5 rounded-xl bg-[#0A0A09] border border-[#2B2825] hover:border-[#E26D27] text-xs font-semibold text-[#F4EBDD] flex items-center gap-1.5 cursor-pointer"
                        >
                          <BookOpen className="w-3.5 h-3.5 text-[#E26D27]" />
                          <span>Edit Settings & Rules</span>
                        </button>
                      </div>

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
                    </>
                  ) : (
                    <div className="text-center py-1">
                      <p className="text-sm text-[#B6ABA0]">
                        Waiting for the host to start the round...
                      </p>
                    </div>
                  )}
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

            {/* ACTIVE CARD DISTRIBUTION, CLUE & DISCUSSION PHASES */}
            {(room.phase === 'CARD_DISTRIBUTION' ||
              room.phase === 'CLUE_ROUND' ||
              room.phase === 'DISCUSSION') && (
              <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
                {/* Private Hold-to-Reveal Secret Card (or Spectator Live View) */}
                <div className="md:col-span-5">
                  {isSpectator ? (
                    <div className="rounded-3xl border border-[#2B2825] bg-[#141312] min-h-[340px] p-6 flex flex-col justify-center items-center text-center">
                      <Eye className="w-8 h-8 text-[#E26D27] mb-3" />
                      <h3 className="text-2xl font-semibold font-display">
                        Spectator Mode
                      </h3>
                      <p className="mt-2 text-xs text-[#B6ABA0] max-w-xs">
                        {myPlayer?.supportingPlayerName
                          ? `You are cheering for ${myPlayer.supportingPlayerName} in Round ${room.roundNumber}. `
                          : `You are watching Round ${room.roundNumber} live. `}
                        Secret cards are strictly hidden from spectators — listen live on voice chat and drop reactions!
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
                          ? hasPeekedCard || peekedPlayerIds.includes(myPlayerId)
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
                              {hasPeekedCard || peekedPlayerIds.includes(myPlayerId) ? (
                                <span className="inline-flex items-center gap-1">
                                  <Check className="w-4 h-4" aria-hidden="true" />
                                  Card opened
                                </span>
                              ) : (
                                `Round ${room.roundNumber}`
                              )}
                            </p>
                            <h3 className="mt-1.5 text-2xl sm:text-3xl font-semibold font-display text-[#F4EBDD] truncate">
                              {myPlayer?.displayName || 'Your Card'}
                            </h3>
                          </div>

                          <div className="my-auto py-6">
                            <div className="inline-block px-5 py-3 rounded-2xl bg-[#0A0A09] border border-[#E26D27]">
                              <p className="text-sm font-semibold font-display text-[#F4EBDD]">
                                {room.phase === 'CARD_DISTRIBUTION' &&
                                !hasPeekedCard &&
                                !peekedPlayerIds.includes(myPlayerId)
                                  ? 'Hold to open your card & get ready'
                                  : 'Hold the card to reveal'}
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
                                Keep it tight. Talk about clues over voice chat without handing the word to the Oniro.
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

                {/* Synced Timer, Card-Open Wait Progress & Host Controls */}
                <div className="md:col-span-7 space-y-5">
                  <div className="p-6 rounded-2xl bg-[#141312] border border-[#2B2825] flex flex-col sm:flex-row items-center justify-between gap-6">
                    <div>
                      <p className="text-xs font-semibold text-[#E26D27] flex items-center gap-1.5">
                        {room.phase === 'CARD_DISTRIBUTION' && (
                          <Clock className="w-3.5 h-3.5" />
                        )}
                        <span>
                          Round {room.roundNumber}
                          {room.settings.totalRounds > 0
                            ? ` of ${room.settings.totalRounds}`
                            : ''}{' '}
                          ·{' '}
                          {room.phase === 'CARD_DISTRIBUTION'
                            ? 'Opening Secret Cards'
                            : 'Live Discussion'}
                        </span>
                      </p>
                      <h2 className="mt-1 text-3xl font-semibold font-display text-[#F4EBDD]">
                        {room.phase === 'CARD_DISTRIBUTION'
                          ? 'OPEN YOUR CARDS'
                          : 'WHO DEY LIE?'}
                      </h2>
                      <p className="mt-1 text-sm text-[#B6ABA0]">
                        {room.phase === 'CARD_DISTRIBUTION'
                          ? `Timer is paused (${connectedPeekedCount}/${connectedActiveCount} opened). Starts automatically once everyone checks their card.`
                          : 'Talk about your clues on voice chat or in person, then vote out the liar.'}
                      </p>

                      {room.phase === 'CARD_DISTRIBUTION' && isHost && (
                        <div className="mt-4 flex flex-wrap gap-3">
                          <button
                            onClick={() =>
                              onSendAction({ type: 'room:start_discussion_timer' })
                            }
                            className="min-h-[42px] px-4 rounded-xl bg-[#E26D27] text-[#0A0A09] text-sm font-semibold flex items-center gap-2 hover:bg-[#F07E38] cursor-pointer"
                          >
                            <Play className="w-4 h-4" />
                            <span>Start Timer Now</span>
                          </button>
                        </div>
                      )}

                      {room.phase !== 'CARD_DISTRIBUTION' &&
                        isHost &&
                        room.settings.roundTimerSeconds > 0 && (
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
                      remainingSeconds={
                        room.phase === 'CARD_DISTRIBUTION'
                          ? room.settings.roundTimerSeconds
                          : remainingSeconds
                      }
                      totalSeconds={totalTimerForPhase}
                      isPaused={
                        room.phase === 'CARD_DISTRIBUTION' ||
                        room.pausedRemainingMs !== null
                      }
                    />
                  </div>

                  {/* Players at Table (with Peek Readiness & Fan Counts) */}
                  <div className="p-5 rounded-2xl bg-[#141312] border border-[#2B2825] space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-semibold text-[#B6ABA0]">
                        Active Players ({connectedActiveCount}/{activePlayers.length} online)
                      </p>
                      {spectators.length > 0 && (
                        <p className="text-xs font-semibold text-[#E26D27]">
                          {spectators.length}{' '}
                          {spectators.length === 1 ? 'Spectator' : 'Spectators'} watching
                        </p>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {activePlayers.map((p) => {
                        const peeked = peekedPlayerIds.includes(p.id);
                        const fans = fanCounts.get(p.id) || 0;
                        return (
                          <div
                            key={p.id}
                            className={`px-3.5 py-2 rounded-xl border text-xs font-semibold flex items-center gap-1.5 ${
                              room.phase === 'CARD_DISTRIBUTION' && peeked
                                ? 'bg-[#1D1510] border-[#E26D27] text-[#F4EBDD]'
                                : 'bg-[#0A0A09] border-[#2B2825] text-[#F4EBDD]'
                            }`}
                          >
                            {room.phase === 'CARD_DISTRIBUTION' && peeked && (
                              <Check className="w-3.5 h-3.5 text-[#E26D27]" />
                            )}
                            <span>{p.displayName}</span>
                            {p.id === myPlayerId && (
                              <span className="text-[#E26D27]">(You)</span>
                            )}
                            {fans > 0 && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#E26D27]/20 text-[#E26D27]">
                                {fans} {fans === 1 ? 'fan' : 'fans'}
                              </span>
                            )}
                          </div>
                        );
                      })}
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

          {/* Right Social Sidebar: Real Emoji Reactions & Live Chat */}
          <aside
            className={`lg:col-span-4 space-y-4 order-1 lg:order-2 ${
              chatOpenMobile ? 'block' : 'hidden lg:block'
            }`}
          >
            {/* Emoji Reactions Strip */}
            <div className="p-4 rounded-2xl bg-[#141312] border border-[#2B2825]">
              <p className="text-xs font-semibold text-[#B6ABA0] mb-2">
                Quick Reactions
              </p>
              <div className="grid grid-cols-6 gap-1.5">
                {REACTIONS.map(({ emoji, label }) => (
                  <button
                    key={emoji}
                    type="button"
                    aria-label={label}
                    onClick={() => handleSendReaction(emoji)}
                    className="min-h-[42px] rounded-xl bg-[#0A0A09] border border-[#2B2825] hover:border-[#E26D27] text-2xl leading-none flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
                  >
                    <span>{emoji}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Live Table Chat */}
            <div className="rounded-2xl bg-[#141312] border border-[#2B2825] flex flex-col h-[380px] sm:h-[420px]">
              <div className="px-4 py-3 border-b border-[#2B2825] flex items-center justify-between">
                <span className="text-sm font-semibold font-display flex items-center gap-2">
                  <MessageSquare className="w-4 h-4 text-[#E26D27]" />
                  <span>Live Room Chat</span>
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
                        ? 'text-[#E26D27]'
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
                  placeholder={
                    isSpectator
                      ? 'Cheer or react in live chat...'
                      : 'Drop a message or reaction...'
                  }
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

      {/* Enlarged Room QR / Personal Fan QR Modal */}
      {qrModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setQrModalOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-3xl bg-[#141312] border border-[#2B2825] text-[#F4EBDD] shadow-2xl p-6 text-center space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-left">
                <div className="w-9 h-9 rounded-xl bg-[#E26D27]/15 text-[#E26D27] flex items-center justify-center shrink-0">
                  {qrModalTab === 'fan' && !isSpectator ? (
                    <Sparkles className="w-4 h-4" />
                  ) : (
                    <QrCode className="w-4 h-4" />
                  )}
                </div>
                <div>
                  <h2 className="text-lg font-semibold font-display">
                    {qrModalTab === 'fan' && !isSpectator
                      ? 'My Live Fan QR'
                      : 'Scan to Join Room'}
                  </h2>
                  <p className="text-xs text-[#B6ABA0]">
                    {qrModalTab === 'fan' && !isSpectator
                      ? `Fans join cheering for ${myPlayer?.displayName || 'you'}`
                      : 'Joiners enter as Spectators first'}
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

            {!isSpectator && (
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#0A0A09] border border-[#2B2825]">
                <button
                  type="button"
                  onClick={() => setQrModalTab('room')}
                  className={`py-2 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                    qrModalTab === 'room'
                      ? 'bg-[#F4EBDD] text-[#0A0A09]'
                      : 'text-[#B6ABA0] hover:text-[#F4EBDD]'
                  }`}
                >
                  Room QR
                </button>
                <button
                  type="button"
                  onClick={() => setQrModalTab('fan')}
                  className={`py-2 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                    qrModalTab === 'fan'
                      ? 'bg-[#E26D27] text-[#0A0A09]'
                      : 'text-[#B6ABA0] hover:text-[#F4EBDD]'
                  }`}
                >
                  My Fan QR
                </button>
              </div>
            )}

            <div className="inline-block p-4 rounded-2xl bg-white shadow-xl">
              <QRCodeSVG
                value={activeQrUrl}
                size={210}
                level="M"
                bgColor="#FFFFFF"
                fgColor="#0A0A09"
              />
            </div>

            <div className="p-3.5 rounded-2xl bg-[#0A0A09] border border-[#2B2825] space-y-1">
              <p className="text-xs text-[#B6ABA0]">
                {qrModalTab === 'fan' && !isSpectator
                  ? 'Personal Fan Invite · Room Code'
                  : 'Room Code'}
              </p>
              <p className="text-3xl font-semibold font-mono-nums tracking-wider text-[#E26D27]">
                {room.roomCode}
              </p>
              <p className="text-[11px] text-[#B6ABA0]">
                {qrModalTab === 'fan' && !isSpectator
                  ? 'Anyone scanning this joins as your Spectator & Fan — they can hear voice chat & chat live, and NEVER see any player cards.'
                  : 'New joiners enter as Spectators until they request a seat and the Host accepts.'}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => copyInviteLink(activeQrUrl)}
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
                onClick={() =>
                  shareRoom(activeQrUrl, qrModalTab === 'fan' && !isSpectator)
                }
                className="min-h-[44px] px-3 rounded-xl bg-[#E26D27] text-[#0A0A09] text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-[#F07E38] cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>Share</span>
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Room Settings & Rules Modal (Editable by Host, View-Only for Players & Spectators) */}
      {rulesModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setRulesModalOpen(false)}
        >
          <div
            className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl bg-[#141312] border border-[#2B2825] text-[#F4EBDD] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sticky top-0 z-10 px-6 py-4 bg-[#141312]/95 backdrop-blur-sm border-b border-[#2B2825] flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-[#E26D27]/15 text-[#E26D27] flex items-center justify-center shrink-0">
                  <BookOpen className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-lg font-semibold font-display truncate">
                    Room Settings & Rules
                  </h2>
                  <p className="text-xs text-[#B6ABA0] truncate">
                    {isHost
                      ? 'Configure mode, timers, categories & special roles'
                      : 'Only Host can edit Room Settings & Rules'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setRulesModalOpen(false)}
                className="min-h-[38px] min-w-[38px] rounded-xl bg-[#0A0A09] border border-[#2B2825] flex items-center justify-center text-[#B6ABA0] hover:text-[#F4EBDD] cursor-pointer"
                aria-label="Close room settings and rules"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              {isHost ? (
                <>
                  <GameSettingsPanel
                    settings={room.settings}
                    playerCount={activePlayers.length}
                    disabled={room.phase !== 'LOBBY'}
                    customCategories={customCategories}
                    favoriteCategories={favoriteCategories}
                    onToggleFavoriteCategory={onToggleFavoriteCategory}
                    onOpenWordBank={onOpenWordBank}
                    onChange={(next) =>
                      onSendAction({
                        type: 'room:update_settings',
                        settings: next,
                      })
                    }
                  />
                  {room.phase !== 'LOBBY' && (
                    <p className="text-xs text-[#B6ABA0] text-center">
                      Settings are locked while a round is in progress. Return to Lobby to make changes.
                    </p>
                  )}
                </>
              ) : (
                <>
                  <div className="p-3.5 rounded-xl bg-[#1D1510] border border-[#E26D27]/60 flex items-center gap-2.5 text-xs text-[#F4EBDD]">
                    <Lock className="w-4 h-4 text-[#E26D27] shrink-0" />
                    <span>
                      <strong>View Only:</strong> Only the Host can see & edit full room settings. Here are the active rules for this match.
                    </span>
                  </div>

                  <div className="p-4 rounded-2xl bg-[#0A0A09] border border-[#2B2825] space-y-2.5">
                    <p className="text-xs font-semibold text-[#E26D27]">
                      How This Mode Works
                    </p>
                    <p className="text-sm font-semibold font-display text-[#F4EBDD]">
                      {room.settings.gameMode === 'classic'
                        ? 'Classic Oniro'
                        : room.settings.gameMode === 'double_wahala'
                        ? 'Double Wahala'
                        : room.settings.gameMode === 'who_be_that'
                        ? 'Who Be That?'
                        : room.settings.gameMode === 'family_wahala'
                        ? 'Family Wahala'
                        : 'Na Who Sabi? Trivia'}
                    </p>
                    <p className="text-xs text-[#B6ABA0] leading-relaxed">
                      {room.settings.gameMode === 'na_who_sabi'
                        ? 'Players answer timed Nigerian pop culture & trivia questions head-to-head. Fastest accurate answers top the board.'
                        : room.settings.gameMode === 'who_be_that'
                        ? 'Everyone gets a word, but one player gets a closely related odd word. Talk clues and sniff out who has the odd word!'
                        : room.settings.gameMode === 'double_wahala'
                        ? 'Multiple Oniros hide among the squad while everyone else shares the same secret word. Discuss clues and catch every liar.'
                        : 'Players share a secret word while the Oniro bluff with only a subtle hint. Talk over voice chat and vote out the Oniro!'}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div className="p-3.5 rounded-xl bg-[#0A0A09] border border-[#2B2825]">
                      <p className="text-[#B6ABA0]">Rounds</p>
                      <p className="font-semibold text-[#F4EBDD] mt-0.5">
                        {room.settings.totalRounds === 0
                          ? 'Endless'
                          : `${room.settings.totalRounds} Rounds`}
                      </p>
                    </div>
                    <div className="p-3.5 rounded-xl bg-[#0A0A09] border border-[#2B2825]">
                      <p className="text-[#B6ABA0]">Discussion Timer</p>
                      <p className="font-semibold text-[#F4EBDD] mt-0.5">
                        {room.settings.roundTimerSeconds > 0
                          ? `${Math.round(room.settings.roundTimerSeconds / 60)} Minutes`
                          : 'No Timer'}
                      </p>
                    </div>
                    <div className="p-3.5 rounded-xl bg-[#0A0A09] border border-[#2B2825]">
                      <p className="text-[#B6ABA0]">Voting Timer</p>
                      <p className="font-semibold text-[#F4EBDD] mt-0.5">
                        {room.settings.votingTimerSeconds > 0
                          ? `${room.settings.votingTimerSeconds}s`
                          : 'No Timer'}
                      </p>
                    </div>
                    <div className="p-3.5 rounded-xl bg-[#0A0A09] border border-[#2B2825]">
                      <p className="text-[#B6ABA0]">Oniros</p>
                      <p className="font-semibold text-[#F4EBDD] mt-0.5">
                        {resolveImposterCount(Math.max(3, activePlayers.length), room.settings)} ·{' '}
                        {room.settings.imposterGetsHint ? 'With Hint' : 'Blind (No Hint)'}
                      </p>
                    </div>
                  </div>

                  <div className="p-4 rounded-2xl bg-[#0A0A09] border border-[#2B2825] space-y-2">
                    <p className="text-xs font-semibold text-[#B6ABA0]">
                      Word Categories
                    </p>
                    <p className="text-xs text-[#F4EBDD]">
                      {room.settings.randomCategoryEachRound
                        ? 'Random category picked each round'
                        : room.settings.selectedCategories
                            .map(
                              (id) =>
                                [...customCategories, ...CATEGORIES].find(
                                  (c) => c.id === id
                                )?.name || id
                            )
                            .join(', ')}
                    </p>
                  </div>

                  <div className="p-4 rounded-2xl bg-[#0A0A09] border border-[#2B2825] space-y-1.5 text-xs text-[#B6ABA0]">
                    <p className="font-semibold text-[#E26D27]">Spectator Rules</p>
                    <p>• Spectators can watch progress, listen to live voice chat, and send chat or emoji reactions.</p>
                    <p>• Secret player cards are always hidden from spectators.</p>
                    <p>• Tap &ldquo;Send Request to Play&rdquo; anytime if you want the Host to add you as a player.</p>
                  </div>
                </>
              )}

              <button
                type="button"
                onClick={() => setRulesModalOpen(false)}
                className="w-full min-h-[46px] rounded-xl bg-[#F4EBDD] text-[#0A0A09] font-semibold text-sm hover:bg-white cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
