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
import { apiUrl, wsUrl } from './utils/api';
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
  const [showIntro, setShowIntro] = useState<boolean>(
    () => window.location.pathname.replace(/\/+$/, '') !== '/admin'
  );
  const [view, setView] = useState<AppView>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('room') ? 'setup' : 'landing';
  });
  const [setupEntryMode, setSetupEntryMode] = useState<PlayEntryMode>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('room') ? 'online' : 'pass_the_phone';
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
    return [...localCustom, ...DEFAULT_WORD_BANK];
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

  // Online WebSocket & Reconnection State
  const wsRef = useRef<WebSocket | null>(null);
  const manualLeaveRef = useRef<boolean>(false);
  const reconnectAttemptRef = useRef<number>(0);
  const reconnectTimerRef = useRef<number | null>(null);
  const activeRoomCodeRef = useRef<string | null>(null);

  const [onlineRoom, setOnlineRoom] = useState<OnlineRoomSnapshot | null>(null);
  const [myOnlineId, setMyOnlineId] = useState<string | null>(null);
  const [myOnlineCard, setMyOnlineCard] = useState<PlayerCardSecret | null>(null);
  const [onlineError, setOnlineError] = useState<string | null>(null);
  const [onlineConnecting, setOnlineConnecting] = useState(false);
  const [connectionState, setConnectionState] = useState<'connected' | 'reconnecting'>('connected');
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [reactions, setReactions] = useState<EmojiReactionEvent[]>([]);
  const [incomingRtcSignal, setIncomingRtcSignal] = useState<{
    fromPlayerId: string;
    signal: Record<string, unknown>;
    seq: number;
  } | null>(null);
  const rtcSeqRef = useRef(0);
  const recordedOnlineRoundRef = useRef<number>(0);

  const fetchWordsFromServer = () => {
    fetch(apiUrl('/api/words'))
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && Array.isArray(data.words)) {
          const localCustom = loadLocalCustomWords<WordEntry>();
          const merged = [
            ...localCustom.filter(
              (lw) => !data.words.some((sw: WordEntry) => sw.word === lw.word)
            ),
            ...data.words,
          ];
          setWordBank(merged);
        }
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
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
    };
  }, []);

  // Record online round results once into local stats
  useEffect(() => {
    if (
      onlineRoom?.phase === 'RESULTS' &&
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
  }, [onlineRoom]);

  const connectWebSocket = (onOpenSend: (ws: WebSocket) => void) => {
    if (reconnectTimerRef.current) {
      clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    manualLeaveRef.current = false;
    setOnlineConnecting(true);
    setOnlineError(null);

    const ws = new WebSocket(wsUrl());
    wsRef.current = ws;

    ws.onopen = () => {
      setOnlineConnecting(false);
      setConnectionState('connected');
      reconnectAttemptRef.current = 0;
      onOpenSend(ws);
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        if (msg.type === 'room:joined') {
          activeRoomCodeRef.current = msg.roomCode;
          setMyOnlineId(msg.playerId);
          setOnlineRoom(msg.room);
          setChatMessages(msg.room?.chatMessages || []);
          setMyOnlineCard(null);
          recordedOnlineRoundRef.current = 0;
          sessionStorage.setItem(
            `oniro_session_${msg.roomCode}`,
            JSON.stringify({
              playerId: msg.playerId,
              playerToken: msg.playerToken,
            })
          );
          setView('online_room');
        } else if (msg.type === 'room:state') {
          setOnlineRoom(msg.room);
          if (Array.isArray(msg.room?.chatMessages)) {
            setChatMessages(msg.room.chatMessages);
          }
        } else if (msg.type === 'room:private_card') {
          setMyOnlineCard(msg.card);
        } else if (msg.type === 'room:chat_message' && msg.message) {
          setChatMessages((prev) => {
            if (prev.some((m) => m.id === msg.message.id)) return prev;
            return [...prev, msg.message].slice(-80);
          });
        } else if (msg.type === 'room:reaction' && msg.reaction) {
          const rx: EmojiReactionEvent = msg.reaction;
          setReactions((prev) => [...prev.slice(-5), rx]);
          setTimeout(() => {
            setReactions((prev) => prev.filter((item) => item.id !== rx.id));
          }, 2600);
        } else if (msg.type === 'rtc:signal') {
          rtcSeqRef.current += 1;
          setIncomingRtcSignal({
            fromPlayerId: msg.fromPlayerId,
            signal: msg.signal,
            seq: rtcSeqRef.current,
          });
        } else if (msg.type === 'room:error') {
          setOnlineError(msg.message || 'Connection error');
          setOnlineConnecting(false);
        } else if (msg.type === 'room:kicked') {
          manualLeaveRef.current = true;
          activeRoomCodeRef.current = null;
          setOnlineError(msg.message || 'Removed from room.');
          setOnlineRoom(null);
          setView('setup');
        }
      } catch {
        // ignore malformed packets
      }
    };

    ws.onclose = () => {
      if (manualLeaveRef.current || !activeRoomCodeRef.current) return;
      const roomCode = activeRoomCodeRef.current;
      let savedSession: { playerId?: string; playerToken?: string } = {};
      try {
        const raw = sessionStorage.getItem(`oniro_session_${roomCode}`);
        if (raw) savedSession = JSON.parse(raw);
      } catch {
        // ignore
      }
      if (!savedSession.playerId || !savedSession.playerToken) return;

      setConnectionState('reconnecting');
      const delay = Math.min(8000, 1000 * Math.pow(1.6, reconnectAttemptRef.current));
      reconnectAttemptRef.current += 1;
      reconnectTimerRef.current = window.setTimeout(() => {
        connectWebSocket((reWs) => {
          reWs.send(
            JSON.stringify({
              type: 'room:join',
              roomCode,
              playerId: savedSession.playerId,
              playerToken: savedSession.playerToken,
            })
          );
        });
      }, delay);
    };

    ws.onerror = () => {
      setOnlineConnecting(false);
      if (!activeRoomCodeRef.current) {
        setOnlineError('Unable to connect to Oniro multiplayer server.');
      }
    };
  };

  const handleCreateOnlineRoom = (
    hostName: string,
    avatarId: string,
    options?: { visibility: 'private' | 'public'; roomName?: string }
  ) => {
    connectWebSocket((ws) => {
      ws.send(
        JSON.stringify({
          type: 'room:create',
          displayName: hostName,
          avatarId,
          visibility: options?.visibility || 'private',
          roomName: options?.roomName,
          settings: {
            ...settings,
            customCategories,
            customWords: loadLocalCustomWords<WordEntry>(),
          },
        })
      );
    });
  };

  const handleJoinOnlineRoom = (
    roomCode: string,
    displayName: string,
    avatarId: string,
    options?: { asSpectator?: boolean }
  ) => {
    if (!roomCode) {
      setOnlineError('Please enter a room code.');
      return;
    }
    let savedSession: { playerId?: string; playerToken?: string } = {};
    try {
      const raw = sessionStorage.getItem(`oniro_session_${roomCode}`);
      if (raw) savedSession = JSON.parse(raw);
    } catch {
      // ignore
    }

    connectWebSocket((ws) => {
      ws.send(
        JSON.stringify({
          type: 'room:join',
          roomCode,
          displayName,
          avatarId,
          asSpectator: options?.asSpectator,
          playerId: savedSession.playerId,
          playerToken: savedSession.playerToken,
        })
      );
    });
  };

  const handleQuickMatch = (displayName: string) => {
    connectWebSocket((ws) => {
      ws.send(
        JSON.stringify({
          type: 'room:quick_match',
          displayName,
          avatarId: 'default',
          settings: {
            ...settings,
            customCategories,
            customWords: loadLocalCustomWords<WordEntry>(),
          },
        })
      );
    });
  };

  const handleSendOnlineAction = (payload: Record<string, unknown>) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(payload));
    }
  };

  const handleLeaveOnlineRoom = () => {
    manualLeaveRef.current = true;
    activeRoomCodeRef.current = null;
    if (reconnectTimerRef.current) {
      clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    setOnlineRoom(null);
    setMyOnlineId(null);
    setMyOnlineCard(null);
    setChatMessages([]);
    setReactions([]);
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
          connectionState={connectionState}
          chatMessages={chatMessages}
          reactions={reactions}
          incomingRtcSignal={incomingRtcSignal}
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