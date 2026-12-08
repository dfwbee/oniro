import { useEffect, useRef, useState } from 'react';
import { AdminPortal } from './components/AdminPortal';
import { AudioSettingsModal } from './components/AudioSettingsModal';
import { GameEntryAndSetup } from './components/GameEntryAndSetup';
import { InfoModals, InfoModalType } from './components/InfoModals';
import { IntroSplash3D } from './components/IntroSplash3D';
import { OfflineNotice } from './components/OfflineNotice';
import { LandingPage } from './components/LandingPage';
import { OnlineRoom, OnlineRoomSnapshot } from './components/OnlineRoom';
import { PassThePhoneGame } from './components/PassThePhoneGame';
import { StatsModal } from './components/StatsModal';
import { WordBankModal } from './components/WordBankModal';
import { DEFAULT_WORD_BANK } from './data/wordBank';
import type { RealtimeChannel } from '@supabase/supabase-js';
import {
  CategoryId,
  CategoryMeta,
  ChatMessage,
  EmojiReactionEvent,
  FriendEntry,
  GameMode,
  GameSettings,
  LocalProfileStats,
  Player,
  PlayerCardSecret,
  PlayEntryMode,
  WordEntry,
} from './types/game';
import { supabase } from './lib/supabase';
import {
  fetchRoomMessages,
  fetchWordsFromSupabase,
  invokeGameAction,
  subscribeToSupabaseRoom,
} from './services/onlineBackend';
import { afrobeatMusic } from './utils/music';
import { soundFX } from './utils/sound';
import {
  clearLocalStats,
  loadCustomCategories,
  loadFavoriteCategories,
  loadFriendsList,
  loadLocalCustomWords,
  loadLocalStats,
  saveCustomCategories,
  saveFavoriteCategories,
  saveFriendsList,
  saveLocalCustomWords,
  saveRoundToStats,
} from './utils/storage';

type AppView = 'landing' | 'setup' | 'pass_the_phone' | 'online_room';

const INITIAL_PLAYERS: Player[] = [
  { id: 'p-1', displayName: 'Tunde', avatarId: 'default', score: 0, gamesPlayed: 0, wins: 0 },
  { id: 'p-2', displayName: 'Amaka', avatarId: 'default', score: 0, gamesPlayed: 0, wins: 0 },
  { id: 'p-3', displayName: 'Chidi', avatarId: 'default', score: 0, gamesPlayed: 0, wins: 0 },
  { id: 'p-4', displayName: 'Zainab', avatarId: 'default', score: 0, gamesPlayed: 0, wins: 0 },
];

const INITIAL_SETTINGS: GameSettings = {
  gameMode: 'classic',
  imposterPreset: '1',
  customImposterCount: 1,
  imposterGetsHint: true,
  allowAllOniroTwist: true,
  knowEachOtherInDoubleWahala: false,
  selectedCategories: [
    'naija_food',
    'music',
    'slangs_pidgin',
    'family_wahala',
    'yoruba_nollywood',
    'childhood_stories',
    'everyday_naija',
  ],
  randomCategoryEachRound: false,
  roundTimerSeconds: 180,
  votingTimerSeconds: 60,
  tieBreakRule: 'revote',
  soundEnabled: !soundFX.isMuted(),
  totalRounds: 3,
  votingRule: 'plurality',
  anonymousVoting: false,
  finalGuessEnabled: true,
  finalGuessSeconds: 45,
  enableSpecialRoles: false,
  triviaTimerSeconds: 20,
  customCategories: [],
  customWords: [],
};

export default function App() {
  const [isAdminRoute, setIsAdminRoute] = useState<boolean>(
    () => window.location.pathname.replace(/\/+$/, '') === '/admin'
  );
  const [showIntro, setShowIntro] = useState<boolean>(() => {
    const isAdmin = window.location.pathname.replace(/\/+$/, '') === '/admin';
    const hasRoomInvite = Boolean(new URLSearchParams(window.location.search).get('room'));
    return !isAdmin && !hasRoomInvite;
  });
  const [view, setView] = useState<AppView>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('room') ? 'setup' : 'landing';
  });
  const [setupEntryMode, setSetupEntryMode] = useState<PlayEntryMode>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('room') ? 'online' : 'pass_the_phone';
  });
  const [initialFanTargetId] = useState<string | undefined>(() => {
    const fan = new URLSearchParams(window.location.search).get('fan');
    return fan ? fan.trim() : undefined;
  });
  const [players, setPlayers] = useState<Player[]>(INITIAL_PLAYERS);

  // Custom Categories, Custom Words, Favourite Categories & Friends
  const [customCategories, setCustomCategories] = useState<CategoryMeta[]>(() =>
    loadCustomCategories()
  );
  const [favoriteCategories, setFavoriteCategories] = useState<CategoryId[]>(() =>
    loadFavoriteCategories()
  );
  const [friends, setFriends] = useState<FriendEntry[]>(() => loadFriendsList());
  const [wordBank, setWordBank] = useState<WordEntry[]>(() => {
    const localCustom = loadLocalCustomWords<WordEntry>();
    let cachedServer: WordEntry[] = [];
    try {
      const raw = localStorage.getItem('oniro_cached_server_words_v1');
      if (raw) cachedServer = JSON.parse(raw);
    } catch {
      // ignore
    }
    const baseById = new Map<string, WordEntry>();
    for (const w of DEFAULT_WORD_BANK) baseById.set(w.id, w);
    for (const sw of cachedServer) baseById.set(sw.id, sw);
    const mergedBase = Array.from(baseById.values());
    return [
      ...localCustom.filter(
        (lw) => !mergedBase.some((bw) => bw.word.toLowerCase() === lw.word.toLowerCase())
      ),
      ...mergedBase,
    ];
  });

  const [settings, setSettings] = useState<GameSettings>(() => ({
    ...INITIAL_SETTINGS,
    customCategories: loadCustomCategories(),
    customWords: loadLocalCustomWords<WordEntry>(),
  }));
  const [stats, setStats] = useState<LocalProfileStats>(() => loadLocalStats());

  // Modals
  const [infoModal, setInfoModal] = useState<InfoModalType>(null);
  const [wordBankOpen, setWordBankOpen] = useState(false);
  const [statsOpen, setStatsOpen] = useState(false);
  const [audioSettingsOpen, setAudioSettingsOpen] = useState(false);

  // Online Supabase Realtime & Session State
  const realtimeChannelRef = useRef<RealtimeChannel | null>(null);
  const activeRoomCodeRef = useRef<string | null>(null);
  const myPlayerTokenRef = useRef<string | null>(null);
  const fetchedCardRoundRef = useRef<number>(0);
  const fetchedFanCardKeyRef = useRef<string>('');

  const [onlineRoom, setOnlineRoom] = useState<OnlineRoomSnapshot | null>(null);
  const [myOnlineId, setMyOnlineId] = useState<string | null>(null);
  const [myOnlineCard, setMyOnlineCard] = useState<PlayerCardSecret | null>(null);
  // Card of the player a fan is cheering for (sent by the server to that player's fans only)
  const [supportedCard, setSupportedCard] = useState<PlayerCardSecret | null>(null);
  const [onlineError, setOnlineError] = useState<string | null>(null);
  const [onlineConnecting, setOnlineConnecting] = useState(false);
  const [connectionState, setConnectionState] = useState<'connected' | 'reconnecting'>('connected');
  const [serverClockOffsetMs, setServerClockOffsetMs] = useState<number>(0);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [reactions, setReactions] = useState<EmojiReactionEvent[]>([]);
  const [rtcSignals, setRtcSignals] = useState<
    Array<{
      fromPlayerId: string;
      signal: Record<string, unknown>;
      seq: number;
    }>
  >([]);
  const rtcSeqRef = useRef(0);
  const recordedOnlineRoundRef = useRef<number>(0);

  const fetchWordsFromServer = () => {
    fetchWordsFromSupabase()
      .then((serverWords) => {
        if (!serverWords || serverWords.length === 0) return;
        try {
          localStorage.setItem(
            'oniro_cached_server_words_v1',
            JSON.stringify(serverWords)
          );
        } catch {
          // ignore
        }
        const byId = new Map<string, WordEntry>();
        for (const w of DEFAULT_WORD_BANK) byId.set(w.id, w);
        for (const sw of serverWords) byId.set(sw.id, sw);
        const combinedServer = Array.from(byId.values());
        const localCustom = loadLocalCustomWords<WordEntry>();
        const merged = [
          ...localCustom.filter(
            (lw) =>
              !combinedServer.some(
                (sw) => sw.word.toLowerCase() === lw.word.toLowerCase()
              )
          ),
          ...combinedServer,
        ];
        setWordBank(merged);
      })
      .catch(() => {});
  };

  useEffect(() => {
    fetchWordsFromServer();
    afrobeatMusic.autoStart();

    const unsubSfx = soundFX.subscribe(() => {
      const muted = soundFX.isMuted();
      setSettings((prev) =>
        prev.soundEnabled === !muted ? prev : { ...prev, soundEnabled: !muted }
      );
    });

    const onPopState = () => {
      setIsAdminRoute(window.location.pathname.replace(/\/+$/, '') === '/admin');
    };
    window.addEventListener('popstate', onPopState);
    return () => {
      unsubSfx();
      window.removeEventListener('popstate', onPopState);
      if (realtimeChannelRef.current && supabase) {
        supabase.removeChannel(realtimeChannelRef.current);
        realtimeChannelRef.current = null;
      }
    };
  }, []);

  // Record online round results once into local stats & fetch private card per round
  useEffect(() => {
    if (!onlineRoom || !myOnlineId) return;

    if (
      onlineRoom.kickedPlayerIds &&
      onlineRoom.kickedPlayerIds.includes(myOnlineId)
    ) {
      if (realtimeChannelRef.current && supabase) {
        supabase.removeChannel(realtimeChannelRef.current);
        realtimeChannelRef.current = null;
      }
      activeRoomCodeRef.current = null;
      myPlayerTokenRef.current = null;
      setOnlineError('Removed from room by host.');
      setOnlineRoom(null);
      setMyOnlineId(null);
      setMyOnlineCard(null);
      setView('setup');
      return;
    }

    const me = onlineRoom.players.find((p) => p.id === myOnlineId);
    if (me?.isSpectator) {
      setMyOnlineCard(null);
      const fanKey = `${onlineRoom.roundNumber}-${me.supportingPlayerId || ''}`;
      const roundLive =
        onlineRoom.roundNumber > 0 &&
        (onlineRoom.phase === 'CARD_DISTRIBUTION' ||
          onlineRoom.phase === 'DISCUSSION' ||
          onlineRoom.phase === 'CLUE_ROUND' ||
          onlineRoom.phase === 'VOTING' ||
          onlineRoom.phase === 'FINAL_GUESS');
      if (!me.supportingPlayerId || !roundLive) {
        setSupportedCard(null);
        if (!roundLive) fetchedFanCardKeyRef.current = '';
      } else if (
        fetchedFanCardKeyRef.current !== fanKey &&
        myPlayerTokenRef.current
      ) {
        fetchedFanCardKeyRef.current = fanKey;
        invokeGameAction({
          action: 'room:get_fan_card',
          roomCode: onlineRoom.roomCode,
          playerId: myOnlineId,
          playerToken: myPlayerTokenRef.current,
        })
          .then((res) => setSupportedCard(res.fanCard ?? null))
          .catch(() => setSupportedCard(null));
      }
    } else if (
      onlineRoom.roundNumber > 0 &&
      (onlineRoom.phase === 'CARD_DISTRIBUTION' ||
        onlineRoom.phase === 'DISCUSSION' ||
        onlineRoom.phase === 'CLUE_ROUND' ||
        onlineRoom.phase === 'VOTING' ||
        onlineRoom.phase === 'FINAL_GUESS') &&
      fetchedCardRoundRef.current !== onlineRoom.roundNumber &&
      myPlayerTokenRef.current
    ) {
      fetchedCardRoundRef.current = onlineRoom.roundNumber;
      invokeGameAction({
        action: 'room:get_my_card',
        roomCode: onlineRoom.roomCode,
        playerId: myOnlineId,
        playerToken: myPlayerTokenRef.current,
      })
        .then((res) => {
          setMyOnlineCard(res.myCard ?? null);
          if (res.serverNow) {
            setServerClockOffsetMs(res.serverNow - Date.now());
          }
        })
        .catch(() => {});
    }

    if (
      onlineRoom.phase === 'RESULTS' &&
      onlineRoom.lastResult &&
      recordedOnlineRoundRef.current !== onlineRoom.lastResult.roundNumber
    ) {
      recordedOnlineRoundRef.current = onlineRoom.lastResult.roundNumber;
      const updated = saveRoundToStats(
        onlineRoom.lastResult,
        onlineRoom.players,
        'online'
      );
      setStats(updated);
    }
  }, [onlineRoom, myOnlineId]);

  const attachRoomSubscription = async (
    roomCode: string,
    playerId: string,
    playerToken: string,
    room: OnlineRoomSnapshot,
    myCard: PlayerCardSecret | null,
    serverNow?: number
  ) => {
    if (realtimeChannelRef.current && supabase) {
      await supabase.removeChannel(realtimeChannelRef.current);
      realtimeChannelRef.current = null;
    }

    activeRoomCodeRef.current = roomCode;
    myPlayerTokenRef.current = playerToken;
    fetchedCardRoundRef.current = myCard ? room.roundNumber : 0;
    if (serverNow) {
      setServerClockOffsetMs(serverNow - Date.now());
    }
    setMyOnlineId(playerId);
    setOnlineRoom(room);
    setMyOnlineCard(myCard);
    setRtcSignals([]);
    recordedOnlineRoundRef.current = 0;

    sessionStorage.setItem(
      `oniro_session_${roomCode}`,
      JSON.stringify({ playerId, playerToken })
    );

    const history = await fetchRoomMessages(roomCode).catch(() => []);
    setChatMessages(history);

    realtimeChannelRef.current = subscribeToSupabaseRoom(roomCode, playerId, {
      onRoomUpdate: (nextRoom) => {
        setOnlineRoom(nextRoom);
      },
      onChatMessage: (msg) => {
        setChatMessages((prev) => {
          if (prev.some((m) => m.id === msg.id)) return prev;
          return [...prev, msg].slice(-80);
        });
      },
      onReaction: (rx) => {
        setReactions((prev) => [...prev.slice(-5), rx]);
        setTimeout(() => {
          setReactions((prev) => prev.filter((item) => item.id !== rx.id));
        }, 2600);
      },
      onRtcSignal: (fromPlayerId, signal) => {
        rtcSeqRef.current += 1;
        const seq = rtcSeqRef.current;
        setRtcSignals((prev) => [...prev.slice(-100), { fromPlayerId, signal, seq }]);
      },
      onStatusChange: (st) => {
        setConnectionState(st);
      },
    });

    setView('online_room');
  };

  const handleCreateOnlineRoom = async (
    hostName: string,
    avatarId: string,
    options?: { visibility: 'private' | 'public'; roomName?: string }
  ) => {
    setOnlineConnecting(true);
    setOnlineError(null);
    try {
      const res = await invokeGameAction({
        action: 'room:create',
        displayName: hostName,
        avatarId,
        visibility: options?.visibility || 'private',
        roomName: options?.roomName,
        settings: {
          ...settings,
          customCategories,
          customWords: loadLocalCustomWords<WordEntry>(),
        },
      });
      if (res.roomCode && res.playerId && res.playerToken && res.room) {
        await attachRoomSubscription(
          res.roomCode,
          res.playerId,
          res.playerToken,
          res.room,
          res.myCard ?? null,
          res.serverNow
        );
      }
    } catch (err) {
      setOnlineError(
        err instanceof Error
          ? err.message
          : 'Unable to create Oniro multiplayer room.'
      );
    } finally {
      setOnlineConnecting(false);
    }
  };

  const handleJoinOnlineRoom = async (
    roomCode: string,
    displayName: string,
    avatarId: string,
    options?: { asSpectator?: boolean; supportingPlayerId?: string }
  ) => {
    const cleanCode = roomCode.trim().toUpperCase();
    if (!cleanCode) {
      setOnlineError('Please enter a room code.');
      return;
    }
    let savedSession: { playerId?: string; playerToken?: string } = {};
    try {
      const raw = sessionStorage.getItem(`oniro_session_${cleanCode}`);
      if (raw) savedSession = JSON.parse(raw);
    } catch {
      // ignore
    }

    setOnlineConnecting(true);
    setOnlineError(null);
    try {
      const res = await invokeGameAction({
        action: 'room:join',
        roomCode: cleanCode,
        displayName,
        avatarId,
        asSpectator: options?.asSpectator,
        supportingPlayerId: options?.supportingPlayerId,
        playerId: savedSession.playerId,
        playerToken: savedSession.playerToken,
      });
      if (res.roomCode && res.playerId && res.playerToken && res.room) {
        await attachRoomSubscription(
          res.roomCode,
          res.playerId,
          res.playerToken,
          res.room,
          res.myCard ?? null,
          res.serverNow
        );
      }
    } catch (err) {
      setOnlineError(
        err instanceof Error ? err.message : 'Unable to join room.'
      );
    } finally {
      setOnlineConnecting(false);
    }
  };

  const handleQuickMatch = async (displayName: string) => {
    setOnlineConnecting(true);
    setOnlineError(null);
    try {
      const res = await invokeGameAction({
        action: 'room:quick_match',
        displayName,
        avatarId: 'default',
        settings: {
          ...settings,
          customCategories,
          customWords: loadLocalCustomWords<WordEntry>(),
        },
      });
      if (res.roomCode && res.playerId && res.playerToken && res.room) {
        await attachRoomSubscription(
          res.roomCode,
          res.playerId,
          res.playerToken,
          res.room,
          res.myCard ?? null,
          res.serverNow
        );
      }
    } catch (err) {
      setOnlineError(
        err instanceof Error ? err.message : 'Unable to find quick match.'
      );
    } finally {
      setOnlineConnecting(false);
    }
  };

  const handleSendOnlineAction = (payload: Record<string, unknown>) => {
    const actionType = String(payload.type || payload.action || '');
    const roomCode = activeRoomCodeRef.current;
    const playerId = myOnlineId;
    const playerToken = myPlayerTokenRef.current;
    if (!roomCode || !playerId || !playerToken) return;

    if (actionType === 'room:reaction') {
      const senderName =
        onlineRoom?.players.find((p) => p.id === playerId)?.displayName ||
        'Player';
      const reaction: EmojiReactionEvent = {
        id: `rx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        senderId: playerId,
        senderName,
        emoji: String(payload.emoji || '').slice(0, 8),
        timestamp: Date.now(),
      };
      realtimeChannelRef.current
        ?.send({
          type: 'broadcast',
          event: 'reaction',
          payload: { reaction },
        })
        .catch(() => {});
      return;
    }

    if (actionType === 'rtc:signal') {
      realtimeChannelRef.current
        ?.send({
          type: 'broadcast',
          event: 'rtc_signal',
          payload: {
            fromPlayerId: playerId,
            targetPlayerId: String(payload.targetPlayerId || ''),
            signal: payload.signal,
          },
        })
        .catch(() => {});
      return;
    }

    invokeGameAction({
      ...payload,
      action: actionType,
      roomCode,
      playerId,
      playerToken,
    })
      .then((res) => {
        if (res.serverNow) {
          setServerClockOffsetMs(res.serverNow - Date.now());
        }
        if (res.room) {
          setOnlineRoom(res.room);
        }
        if (res.myCard !== undefined) {
          if (res.room) fetchedCardRoundRef.current = res.room.roundNumber;
          setMyOnlineCard(res.myCard);
        }
      })
      .catch((err) => {
        if (actionType !== 'room:sync_timer') {
          setOnlineError(
            err instanceof Error ? err.message : 'Action failed.'
          );
        }
      });
  };

  const handleLeaveOnlineRoom = () => {
    if (realtimeChannelRef.current && supabase) {
      supabase.removeChannel(realtimeChannelRef.current);
      realtimeChannelRef.current = null;
    }
    activeRoomCodeRef.current = null;
    myPlayerTokenRef.current = null;
    fetchedCardRoundRef.current = 0;
    fetchedFanCardKeyRef.current = '';
    setOnlineRoom(null);
    setMyOnlineId(null);
    setMyOnlineCard(null);
    setSupportedCard(null);
    setChatMessages([]);
    setReactions([]);
    setRtcSignals([]);
    setView('setup');
  };

  const handleStartPlaying = (presetMode?: GameMode) => {
    if (presetMode) {
      setSettings((s) => ({
        ...s,
        gameMode: presetMode,
        imposterPreset: presetMode === 'double_wahala' ? '2' : '1',
        selectedCategories:
          presetMode === 'family_wahala'
            ? ['family_wahala']
            : s.selectedCategories,
      }));
    }
    setView('setup');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAddLocalWord = (entry: WordEntry) => {
    const localCustom = loadLocalCustomWords<WordEntry>();
    const nextCustom = [entry, ...localCustom];
    saveLocalCustomWords(nextCustom);
    setWordBank((prev) => [entry, ...prev]);
    setSettings((prev) => ({ ...prev, customWords: nextCustom }));
  };

  const handleAddCustomCategory = (cat: CategoryMeta) => {
    const nextCats = [cat, ...customCategories];
    saveCustomCategories(nextCats);
    setCustomCategories(nextCats);
    setSettings((prev) => ({
      ...prev,
      customCategories: nextCats,
      selectedCategories: prev.selectedCategories.includes(cat.id)
        ? prev.selectedCategories
        : [...prev.selectedCategories, cat.id],
    }));
  };

  const handleToggleFavoriteCategory = (id: CategoryId) => {
    const nextFavs = favoriteCategories.includes(id)
      ? favoriteCategories.filter((c) => c !== id)
      : [...favoriteCategories, id];
    saveFavoriteCategories(nextFavs);
    setFavoriteCategories(nextFavs);
  };

  const handleToggleWordActive = (id: string) => {
    setWordBank((prev) =>
      prev.map((w) => (w.id === id ? { ...w, isActive: !w.isActive } : w))
    );
  };

  const handleAddFriend = (displayName: string) => {
    const clean = displayName.trim();
    if (!clean) return;
    if (
      friends.some((f) => f.displayName.toLowerCase() === clean.toLowerCase())
    ) {
      return;
    }
    const next = [
      {
        id: `fr-${Date.now()}`,
        displayName: clean,
        addedAt: new Date().toISOString(),
      },
      ...friends,
    ];
    saveFriendsList(next);
    setFriends(next);
  };

  const handleRemoveFriend = (id: string) => {
    const next = friends.filter((f) => f.id !== id);
    saveFriendsList(next);
    setFriends(next);
  };

  if (isAdminRoute) {
    return (
      <AdminPortal
        words={wordBank}
        onRefreshFromServer={fetchWordsFromServer}
        onExitAdmin={() => {
          window.history.pushState({}, '', '/');
          setIsAdminRoute(false);
          setView('landing');
        }}
      />
    );
  }

  return (
    <>
      <OfflineNotice />
      {view === 'landing' && (
        <LandingPage
          onStartPlaying={handleStartPlaying}
          onOpenWordBank={() => setWordBankOpen(true)}
          onOpenStats={() => setStatsOpen(true)}
          onOpenInfo={(m) => setInfoModal(m)}
          onOpenSettings={() => setAudioSettingsOpen(true)}
          wordCount={wordBank.filter((w) => w.isActive).length}
        />
      )}

      {view === 'setup' && (
        <GameEntryAndSetup
          initialEntryMode={setupEntryMode}
          initialFanTargetId={initialFanTargetId}
          players={players}
          settings={settings}
          customCategories={customCategories}
          favoriteCategories={favoriteCategories}
          friends={friends}
          onToggleFavoriteCategory={handleToggleFavoriteCategory}
          onOpenWordBank={() => setWordBankOpen(true)}
          onOpenSettings={() => setAudioSettingsOpen(true)}
          onAddFriend={handleAddFriend}
          onRemoveFriend={handleRemoveFriend}
          onUpdatePlayers={setPlayers}
          onUpdateSettings={(next) => {
            setSettings({
              ...next,
              customCategories,
              customWords: loadLocalCustomWords<WordEntry>(),
            });
            soundFX.setMuted(!next.soundEnabled);
          }}
          onStartPassThePhone={() => {
            setSetupEntryMode('pass_the_phone');
            setView('pass_the_phone');
          }}
          onCreateOnlineRoom={handleCreateOnlineRoom}
          onJoinOnlineRoom={handleJoinOnlineRoom}
          onQuickMatch={handleQuickMatch}
          onlineError={onlineError}
          onlineConnecting={onlineConnecting}
          onBackHome={() => setView('landing')}
        />
      )}

      {view === 'pass_the_phone' && (
        <PassThePhoneGame
          players={players}
          settings={settings}
          wordBank={wordBank}
          onUpdatePlayers={setPlayers}
          onUpdateSettings={setSettings}
          onOpenSettings={() => setAudioSettingsOpen(true)}
          onRoundComplete={(result, updatedPlayers) => {
            const nextStats = saveRoundToStats(
              result,
              updatedPlayers,
              'pass_the_phone'
            );
            setStats(nextStats);
          }}
          onExitToSetup={() => setView('setup')}
        />
      )}

      {view === 'online_room' && onlineRoom && myOnlineId && (
        <OnlineRoom
          room={onlineRoom}
          myPlayerId={myOnlineId}
          myCard={myOnlineCard}
          supportedCard={supportedCard}
          connectionState={connectionState}
          serverClockOffsetMs={serverClockOffsetMs}
          chatMessages={chatMessages}
          reactions={reactions}
          rtcSignals={rtcSignals}
          onConsumeRtcSignals={(upToSeq) =>
            setRtcSignals((prev) => prev.filter((item) => item.seq > upToSeq))
          }
          customCategories={customCategories}
          favoriteCategories={favoriteCategories}
          onToggleFavoriteCategory={handleToggleFavoriteCategory}
          onOpenWordBank={() => setWordBankOpen(true)}
          onOpenSettings={() => setAudioSettingsOpen(true)}
          onAddFriend={handleAddFriend}
          friendNames={friends.map((f) => f.displayName)}
          onSendAction={handleSendOnlineAction}
          onLeaveRoom={handleLeaveOnlineRoom}
        />
      )}

      <InfoModals
        activeModal={infoModal}
        onClose={() => setInfoModal(null)}
        onStartPlaying={() => handleStartPlaying()}
      />

      <WordBankModal
        isOpen={wordBankOpen}
        onClose={() => setWordBankOpen(false)}
        words={wordBank}
        customCategories={customCategories}
        favoriteCategories={favoriteCategories}
        onAddCustomCategory={handleAddCustomCategory}
        onToggleFavoriteCategory={handleToggleFavoriteCategory}
        onAddLocalWord={handleAddLocalWord}
        onToggleWordActive={handleToggleWordActive}
      />

      <StatsModal
        isOpen={statsOpen}
        onClose={() => setStatsOpen(false)}
        stats={stats}
        onResetStats={() => setStats(clearLocalStats())}
      />

      <AudioSettingsModal
        isOpen={audioSettingsOpen}
        onClose={() => setAudioSettingsOpen(false)}
        onSoundMutedChange={(muted) =>
          setSettings((prev) => ({ ...prev, soundEnabled: !muted }))
        }
      />

      {showIntro && <IntroSplash3D onComplete={() => setShowIntro(false)} />}
    </>
  );
}