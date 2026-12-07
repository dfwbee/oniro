import Wordmark from './Wordmark';
import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Eye,
  Globe,
  Lock,
  Plus,
  RefreshCw,
  Settings,
  Smartphone,
  Trash2,
  UserPlus,
  Users,
  Zap,
} from 'lucide-react';
import {
  CategoryId,
  CategoryMeta,
  FriendEntry,
  GameSettings,
  Player,
  PlayEntryMode,
  PublicRoomSummary,
} from '../types/game';
import { isSupabaseConfigured } from '../lib/supabase';
import { fetchPublicRoomsFromSupabase } from '../services/onlineBackend';
import { loadPlayerHandle, savePlayerHandle } from '../utils/storage';
import { GameSettingsPanel } from './GameSettingsPanel';

interface GameEntryAndSetupProps {
  initialEntryMode: PlayEntryMode;
  initialFanTargetId?: string;
  players: Player[];
  settings: GameSettings;
  customCategories: CategoryMeta[];
  favoriteCategories: CategoryId[];
  friends: FriendEntry[];
  onToggleFavoriteCategory: (id: CategoryId) => void;
  onOpenWordBank: () => void;
  onOpenSettings: () => void;
  onAddFriend: (name: string) => void;
  onRemoveFriend: (id: string) => void;
  onUpdatePlayers: (players: Player[]) => void;
  onUpdateSettings: (settings: GameSettings) => void;
  onStartPassThePhone: () => void;
  onCreateOnlineRoom: (
    hostName: string,
    avatarId: string,
    options?: { visibility: 'private' | 'public'; roomName?: string }
  ) => void;
  onJoinOnlineRoom: (
    roomCode: string,
    displayName: string,
    avatarId: string,
    options?: { asSpectator?: boolean; supportingPlayerId?: string }
  ) => void;
  onQuickMatch: (displayName: string) => void;
  onlineError: string | null;
  onlineConnecting: boolean;
  onBackHome: () => void;
}

export const GameEntryAndSetup: React.FC<GameEntryAndSetupProps> = ({
  initialEntryMode,
  initialFanTargetId,
  players,
  settings,
  customCategories,
  favoriteCategories,
  friends,
  onToggleFavoriteCategory,
  onOpenWordBank,
  onOpenSettings,
  onAddFriend,
  onRemoveFriend,
  onUpdatePlayers,
  onUpdateSettings,
  onStartPassThePhone,
  onCreateOnlineRoom,
  onJoinOnlineRoom,
  onQuickMatch,
  onlineError,
  onlineConnecting,
  onBackHome,
}) => {
  const [entryMode, setEntryMode] = useState<PlayEntryMode>(initialEntryMode);

  // Pass-the-Phone add player state
  const [newName, setNewName] = useState('');
  const [nameError, setNameError] = useState('');

  // Online entry state
  const [onlineAction, setOnlineAction] = useState<'create' | 'join' | 'public'>(() => {
    const code = new URLSearchParams(window.location.search).get('room');
    return code ? 'join' : 'create';
  });
  const [onlineName, setOnlineName] = useState(() => loadPlayerHandle());
  const [roomVisibility, setRoomVisibility] = useState<'private' | 'public'>('private');
  const [roomTitle, setRoomTitle] = useState('');
  const [joinCode, setJoinCode] = useState(() => {
    const code = new URLSearchParams(window.location.search).get('room');
    return code ? code.trim().toUpperCase() : '';
  });

  // Public matchmaking directory & Friends
  const [publicRooms, setPublicRooms] = useState<PublicRoomSummary[]>([]);
  const [loadingPublic, setLoadingPublic] = useState(false);
  const [friendNameInput, setFriendNameInput] = useState('');

  const fetchPublicRooms = () => {
    setLoadingPublic(true);
    fetchPublicRoomsFromSupabase()
      .then((rooms) => {
        setPublicRooms(rooms);
      })
      .catch(() => {})
      .finally(() => setLoadingPublic(false));
  };

  useEffect(() => {
    if (entryMode === 'online') {
      fetchPublicRooms();
    }
  }, [entryMode, onlineAction]);

  const handleAddPlayer = (e: React.FormEvent) => {
    e.preventDefault();
    setNameError('');
    const trimmed = newName.trim();
    if (!trimmed) {
      setNameError('Enter a player name first.');
      return;
    }
    if (players.length >= 30) {
      setNameError('Maximum of 30 players reached.');
      return;
    }
    if (
      players.some(
        (p) => p.displayName.toLowerCase() === trimmed.toLowerCase()
      )
    ) {
      setNameError('Someone already has that name. Add an initial or nickname');
      return;
    }

    const nextPlayer: Player = {
      id: `p-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      displayName: trimmed,
      avatarId: 'default',
      score: 0,
      gamesPlayed: 0,
      wins: 0,
    };

    onUpdatePlayers([...players, nextPlayer]);
    setNewName('');
  };

  const handleRemovePlayer = (id: string) => {
    onUpdatePlayers(players.filter((p) => p.id !== id));
  };

  const movePlayer = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= players.length) return;
    const copy = [...players];
    [copy[index], copy[target]] = [copy[target], copy[index]];
    onUpdatePlayers(copy);
  };

  const handleOnlineSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = onlineName.trim() || 'Naija Player';
    savePlayerHandle(cleanName);
    if (onlineAction === 'create') {
      onCreateOnlineRoom(cleanName, 'default', {
        visibility: roomVisibility,
        roomName: roomTitle.trim() || undefined,
      });
    } else if (onlineAction === 'join') {
      onJoinOnlineRoom(joinCode.trim().toUpperCase(), cleanName, 'default', {
        asSpectator: true,
        supportingPlayerId: initialFanTargetId,
      });
    }
  };

  const handleAddFriendSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = friendNameInput.trim();
    if (!clean) return;
    onAddFriend(clean);
    setFriendNameInput('');
  };

  const minPlayersNeeded = settings.gameMode === 'na_who_sabi' ? 2 : 3;

  return (
    <div className="min-h-screen bg-[#0A0A09] text-[#F4EBDD] pb-28 sm:pb-12">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-[#0A0A09]/90 backdrop-blur-md border-b border-[#2B2825]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <button
            onClick={onBackHome}
            className="min-h-[44px] px-3 rounded-xl text-sm font-medium text-[#B6ABA0] hover:text-[#F4EBDD] flex items-center gap-2 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </button>

          <span className="text-xl font-semibold font-display text-[#F4EBDD]">
            <Wordmark />
          </span>

          <button
            onClick={onOpenSettings}
            className="min-h-[40px] px-3 rounded-xl bg-[#141312] border border-[#2B2825] text-xs font-semibold text-[#F4EBDD] hover:border-[#E26D27] flex items-center gap-1.5 cursor-pointer"
            aria-label="Audio settings"
          >
            <Settings className="w-4 h-4 text-[#E26D27]" />
            <span>Settings</span>
          </button>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 sm:pt-10">
        {/* Major Play Option Switcher */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-8">
          <button
            type="button"
            onClick={() => setEntryMode('pass_the_phone')}
            className={`p-5 rounded-2xl border text-left transition-colors cursor-pointer flex items-start gap-4 ${
              entryMode === 'pass_the_phone'
                ? 'bg-[#F4EBDD] border-[#F4EBDD] text-[#0A0A09]'
                : 'bg-[#141312] border-[#2B2825] text-[#F4EBDD] hover:border-[#E26D27]'
            }`}
          >
            <div
              className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                entryMode === 'pass_the_phone'
                  ? 'bg-[#E26D27] text-[#0A0A09]'
                  : 'bg-[#E26D27]/15 text-[#E26D27]'
              }`}
            >
              <Smartphone className="w-5 h-5" />
            </div>
            <div>
              <p
                className={`text-xs font-semibold ${
                  entryMode === 'pass_the_phone'
                    ? 'text-[#B84F14]'
                    : 'text-[#E26D27]'
                }`}
              >
                Option A · Local Party
              </p>
              <h2 className="text-xl font-semibold font-display mt-0.5">
                Pass the Phone
              </h2>
              <p
                className={`text-xs sm:text-sm mt-1 ${
                  entryMode === 'pass_the_phone'
                    ? 'text-[#3F3A34]'
                    : 'text-[#B6ABA0]'
                }`}
              >
                One device passed around the circle. Includes Classic, Family Wahala & Na Who Sabi trivia.
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setEntryMode('online')}
            className={`p-5 rounded-2xl border text-left transition-colors cursor-pointer flex items-start gap-4 ${
              entryMode === 'online'
                ? 'bg-[#F4EBDD] border-[#F4EBDD] text-[#0A0A09]'
                : 'bg-[#141312] border-[#2B2825] text-[#F4EBDD] hover:border-[#E26D27]'
            }`}
          >
            <div
              className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                entryMode === 'online'
                  ? 'bg-[#0A0A09] text-[#F4EBDD]'
                  : 'bg-[#1E1C1A] text-[#F4EBDD]'
              }`}
            >
              <Globe className="w-5 h-5" />
            </div>
            <div>
              <p
                className={`text-xs font-semibold ${
                  entryMode === 'online' ? 'text-[#B84F14]' : 'text-[#E26D27]'
                }`}
              >
                Option B · Remote Multiplayer
              </p>
              <h2 className="text-xl font-semibold font-display mt-0.5">
                Play Online
              </h2>
              <p
                className={`text-xs sm:text-sm mt-1 ${
                  entryMode === 'online' ? 'text-[#3F3A34]' : 'text-[#B6ABA0]'
                }`}
              >
                Private codes, invite links, public matchmaking, chat, reactions, spectators & voice chat.
              </p>
            </div>
          </button>
        </div>

        {/* PASS THE PHONE SETUP */}
        {entryMode === 'pass_the_phone' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Column: Player Management */}
            <section className="lg:col-span-5 p-5 sm:p-6 rounded-2xl bg-[#141312] border border-[#2B2825]">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-xl font-semibold font-display flex items-center gap-2">
                    <Users className="w-5 h-5 text-[#E26D27]" />
                    <span>Squad Roster</span>
                  </h3>
                  <p className="text-xs text-[#B6ABA0] mt-0.5">
                    {players.length} of 30 players · Arrange pass order
                  </p>
                </div>
              </div>

              <form onSubmit={handleAddPlayer} className="mt-4 space-y-3">
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="Player name (e.g. Tunde, Chidi, Amaka)"
                    maxLength={22}
                    className="flex-1 px-4 py-3 rounded-xl bg-[#0A0A09] border border-[#2B2825] text-sm text-[#F4EBDD] placeholder:text-[#787166] focus:outline-none focus:border-[#E26D27]"
                  />
                  <button
                    type="submit"
                    className="min-h-[44px] px-4 rounded-xl bg-[#E26D27] text-[#0A0A09] font-semibold text-sm flex items-center gap-1.5 hover:bg-[#F07E38] cursor-pointer shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Add</span>
                  </button>
                </div>

                {nameError && (
                  <p className="text-xs text-[#FF7A66]">{nameError}</p>
                )}
              </form>

              <div className="mt-4 divide-y divide-[#2B2825] rounded-xl bg-[#0A0A09] border border-[#2B2825] max-h-[380px] overflow-y-auto">
                {players.map((p, idx) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between gap-2 px-4 py-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="text-xs font-mono-nums text-[#E26D27] w-6">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <span className="font-semibold text-sm text-[#F4EBDD] truncate">
                        {p.displayName}
                      </span>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => movePlayer(idx, -1)}
                        className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#B6ABA0] hover:bg-[#1E1C1A] disabled:opacity-25 cursor-pointer"
                        aria-label={`Move ${p.displayName} up`}
                      >
                        <ArrowUp className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === players.length - 1}
                        onClick={() => movePlayer(idx, 1)}
                        className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#B6ABA0] hover:bg-[#1E1C1A] disabled:opacity-25 cursor-pointer"
                        aria-label={`Move ${p.displayName} down`}
                      >
                        <ArrowDown className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemovePlayer(p.id)}
                        className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#B6ABA0] hover:text-[#FF7A66] hover:bg-[#1E1C1A] cursor-pointer"
                        aria-label={`Remove ${p.displayName}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {players.length < minPlayersNeeded && (
                <p className="mt-3 text-xs text-[#E26D27]">
                  Add at least {minPlayersNeeded - players.length} more player(s) to start.
                </p>
              )}
            </section>

            {/* Right Column: Game Settings + Start CTA */}
            <section className="lg:col-span-7 p-5 sm:p-6 rounded-2xl bg-[#141312] border border-[#2B2825]">
              <h3 className="text-xl font-semibold font-display mb-5">
                Round Configuration & Rules
              </h3>
              <GameSettingsPanel
                settings={settings}
                playerCount={players.length}
                customCategories={customCategories}
                favoriteCategories={favoriteCategories}
                onToggleFavoriteCategory={onToggleFavoriteCategory}
                onOpenWordBank={onOpenWordBank}
                onChange={onUpdateSettings}
              />

              <div className="mt-8 pt-6 border-t border-[#2B2825]">
                <button
                  type="button"
                  disabled={players.length < minPlayersNeeded}
                  onClick={onStartPassThePhone}
                  className="w-full min-h-12 px-6 py-4 rounded-xl bg-[#E26D27] text-[#0A0A09] font-semibold text-base hover:bg-[#F07E38] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
                >
                  {settings.gameMode === 'na_who_sabi'
                    ? `Start Trivia (${players.length} Players)`
                    : `Prepare Secret Cards (${players.length} Players)`}
                </button>
              </div>
            </section>
          </div>
        )}

        {/* PLAY ONLINE ENTRY */}
        {entryMode === 'online' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left: Create / Join / Public Matchmaking */}
            <div className="lg:col-span-7 p-6 sm:p-8 rounded-2xl bg-[#141312] border border-[#2B2825]">
              <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#0A0A09] rounded-xl border border-[#2B2825]">
                <button
                  type="button"
                  onClick={() => setOnlineAction('create')}
                  className={`min-h-[42px] rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                    onlineAction === 'create'
                      ? 'bg-[#E26D27] text-[#0A0A09]'
                      : 'text-[#B6ABA0] hover:text-[#F4EBDD]'
                  }`}
                >
                  Create Room
                </button>
                <button
                  type="button"
                  onClick={() => setOnlineAction('join')}
                  className={`min-h-[42px] rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                    onlineAction === 'join'
                      ? 'bg-[#F4EBDD] text-[#0A0A09]'
                      : 'text-[#B6ABA0] hover:text-[#F4EBDD]'
                  }`}
                >
                  Join with Code
                </button>
                <button
                  type="button"
                  onClick={() => setOnlineAction('public')}
                  className={`min-h-[42px] rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                    onlineAction === 'public'
                      ? 'bg-[#E26D27] text-[#0A0A09]'
                      : 'text-[#B6ABA0] hover:text-[#F4EBDD]'
                  }`}
                >
                  Public Match
                </button>
              </div>

              <div className="mt-5">
                <label className="block text-sm font-semibold text-[#F4EBDD] mb-2">
                  Your Display Name
                </label>
                <input
                  type="text"
                  value={onlineName}
                  onChange={(e) => setOnlineName(e.target.value)}
                  placeholder="Enter your name or nickname"
                  maxLength={22}
                  className="w-full px-4 py-3 rounded-xl bg-[#0A0A09] border border-[#2B2825] text-base text-[#F4EBDD] placeholder:text-[#787166] focus:outline-none focus:border-[#E26D27]"
                />
              </div>

              {!isSupabaseConfigured && (
                <div className="mt-4 p-4 rounded-xl bg-[#0A0A09] border border-[#E26D27]/60 text-xs text-[#B6ABA0] space-y-1">
                  <p className="font-semibold text-[#E26D27]">
                    Supabase Online Backend Not Configured Yet
                  </p>
                  <p>
                    Add <code className="text-[#F4EBDD]">VITE_SUPABASE_URL</code> and{' '}
                    <code className="text-[#F4EBDD]">VITE_SUPABASE_ANON_KEY</code> in Vercel/env and deploy the{' '}
                    <code className="text-[#F4EBDD]">supabase/</code> schema &amp; Edge Functions to enable online rooms. Pass the Phone works offline anytime.
                  </p>
                </div>
              )}

              {onlineAction !== 'public' ? (
                <form onSubmit={handleOnlineSubmit} className="mt-5 space-y-5">
                  {onlineAction === 'create' && (
                    <>
                      <div>
                        <label className="block text-sm font-semibold text-[#F4EBDD] mb-2">
                          Room Visibility
                        </label>
                        <div className="grid grid-cols-2 gap-3">
                          <button
                            type="button"
                            onClick={() => setRoomVisibility('private')}
                            className={`p-3 rounded-xl border text-left cursor-pointer flex items-center gap-3 ${
                              roomVisibility === 'private'
                                ? 'bg-[#F4EBDD] border-[#F4EBDD] text-[#0A0A09]'
                                : 'bg-[#0A0A09] border-[#2B2825] text-[#B6ABA0]'
                            }`}
                          >
                            <Lock className="w-4 h-4 shrink-0" />
                            <div>
                              <p className="text-xs font-semibold">Private</p>
                              <p className="text-xs opacity-75">
                                Code or invite link only
                              </p>
                            </div>
                          </button>
                          <button
                            type="button"
                            onClick={() => setRoomVisibility('public')}
                            className={`p-3 rounded-xl border text-left cursor-pointer flex items-center gap-3 ${
                              roomVisibility === 'public'
                                ? 'bg-[#E26D27] border-[#E26D27] text-[#0A0A09]'
                                : 'bg-[#0A0A09] border-[#2B2825] text-[#B6ABA0]'
                            }`}
                          >
                            <Globe className="w-4 h-4 shrink-0" />
                            <div>
                              <p className="text-xs font-semibold">Public</p>
                              <p className="text-xs opacity-75">
                                Listed in matchmaking
                              </p>
                            </div>
                          </button>
                        </div>
                      </div>

                      {roomVisibility === 'public' && (
                        <div>
                          <label className="block text-xs font-semibold text-[#B6ABA0] mb-1.5">
                            Public Room Title (Optional)
                          </label>
                          <input
                            type="text"
                            value={roomTitle}
                            onChange={(e) => setRoomTitle(e.target.value)}
                            placeholder="e.g. Lagos Friday Night Wahala"
                            maxLength={34}
                            className="w-full px-4 py-3 rounded-xl bg-[#0A0A09] border border-[#2B2825] text-sm text-[#F4EBDD] focus:outline-none focus:border-[#E26D27]"
                          />
                        </div>
                      )}
                    </>
                  )}

                  {onlineAction === 'join' && (
                    <div className="space-y-3">
                      <div>
                        <label className="block text-sm font-semibold text-[#F4EBDD] mb-2">
                          Room Code
                        </label>
                        <input
                          type="text"
                          required
                          value={joinCode}
                          onChange={(e) =>
                            setJoinCode(e.target.value.toUpperCase())
                          }
                          placeholder="e.g. NJA42"
                          maxLength={8}
                          className="w-full px-4 py-4 rounded-xl bg-[#0A0A09] border border-[#2B2825] text-lg font-mono-nums font-semibold text-[#E26D27] placeholder:text-[#5B554C] focus:outline-none focus:border-[#E26D27]"
                        />
                      </div>

                      <div className="p-3.5 rounded-xl bg-[#0A0A09] border border-[#2B2825] text-xs text-[#B6ABA0] space-y-1">
                        <p className="font-semibold text-[#F4EBDD] flex items-center gap-1.5">
                          <Eye className="w-3.5 h-3.5 text-[#E26D27]" />
                          <span>Spectator Access Control</span>
                        </p>
                        <p>
                          Everyone enters as a Spectator first so you can watch live, chat, and hear voice chat without seeing any secret cards. Send a seat request inside the room if you want the Host to accept you as a player.
                        </p>
                        {initialFanTargetId && (
                          <p className="text-[#E26D27] font-semibold pt-1">
                            Joined via a player&apos;s personal Fan Invite — you&apos;ll appear as their live fan without access to any player cards.
                          </p>
                        )}
                      </div>
                    </div>
                  )}

                  {onlineError && (
                    <div className="p-4 rounded-xl bg-[#2D140E] border border-[#E26D27] text-sm text-[#F4EBDD]">
                      {onlineError}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={onlineConnecting}
                    className={`w-full min-h-[52px] px-6 py-4 rounded-xl font-semibold text-base transition-colors cursor-pointer disabled:opacity-50 ${
                      onlineAction === 'create'
                        ? 'bg-[#E26D27] text-[#0A0A09] hover:bg-[#F07E38]'
                        : 'bg-[#F4EBDD] text-[#0A0A09] hover:bg-white'
                    }`}
                  >
                    {onlineConnecting
                      ? 'Connecting...'
                      : onlineAction === 'create'
                      ? `Create ${roomVisibility === 'public' ? 'Public' : 'Private'} Room`
                      : 'Join Room as Spectator'}
                  </button>
                </form>
              ) : (
                <div className="mt-5 space-y-4">
                  <button
                    type="button"
                    disabled={onlineConnecting}
                    onClick={() => {
                      const clean = onlineName.trim() || 'Naija Player';
                      savePlayerHandle(clean);
                      onQuickMatch(clean);
                    }}
                    className="w-full min-h-[52px] px-6 py-4 rounded-xl bg-[#E26D27] text-[#0A0A09] font-semibold text-base flex items-center justify-center gap-2 hover:bg-[#F07E38] cursor-pointer"
                  >
                    <Zap className="w-4 h-4 fill-current" />
                    <span>Quick Match (Auto-Join or Open Public Table)</span>
                  </button>

                  <div className="flex items-center justify-between pt-2">
                    <span className="text-xs font-semibold text-[#B6ABA0]">
                      Active Public Lobbies ({publicRooms.length})
                    </span>
                    <button
                      type="button"
                      onClick={fetchPublicRooms}
                      className="text-xs font-semibold text-[#E26D27] flex items-center gap-1 cursor-pointer"
                    >
                      <RefreshCw
                        className={`w-3.5 h-3.5 ${
                          loadingPublic ? 'animate-spin' : ''
                        }`}
                      />
                      <span>Refresh</span>
                    </button>
                  </div>

                  {publicRooms.length === 0 ? (
                    <div className="p-6 rounded-xl bg-[#0A0A09] border border-[#2B2825] text-center text-sm text-[#B6ABA0]">
                      No public rooms open right now. Tap Quick Match above to open one!
                    </div>
                  ) : (
                    <div className="space-y-3 max-h-[300px] overflow-y-auto">
                      {publicRooms.map((pr) => (
                        <div
                          key={pr.roomCode}
                          className="p-4 rounded-xl bg-[#0A0A09] border border-[#2B2825] flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <p className="font-semibold text-sm text-[#F4EBDD] truncate">
                              {pr.roomName}
                            </p>
                            <p className="text-xs text-[#B6ABA0] mt-0.5">
                              Host: {pr.hostName} · {pr.playerCount} players ·{' '}
                              {pr.phase === 'LOBBY' ? 'Waiting' : 'In Progress'}
                            </p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                const clean = onlineName.trim() || 'Naija Player';
                                savePlayerHandle(clean);
                                onJoinOnlineRoom(pr.roomCode, clean, 'default', {
                                  asSpectator: pr.phase !== 'LOBBY',
                                });
                              }}
                              className="min-h-[38px] px-4 rounded-lg bg-[#F4EBDD] text-[#0A0A09] text-xs font-semibold cursor-pointer flex items-center gap-1"
                            >
                              {pr.phase !== 'LOBBY' && (
                                <Eye className="w-3.5 h-3.5" />
                              )}
                              <span>{pr.phase === 'LOBBY' ? 'Join' : 'Watch'}</span>
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Right: Friends List */}
            <div className="lg:col-span-5 p-6 rounded-2xl bg-[#141312] border border-[#2B2825] space-y-4">
              <div>
                <h3 className="text-lg font-semibold font-display">
                  Squad Friends List
                </h3>
                <p className="text-xs text-[#B6ABA0] mt-0.5">
                  Save regular players and spot when they host a public room.
                </p>
              </div>

              <form onSubmit={handleAddFriendSubmit} className="flex gap-2">
                <input
                  type="text"
                  value={friendNameInput}
                  onChange={(e) => setFriendNameInput(e.target.value)}
                  placeholder="Friend's display name"
                  maxLength={22}
                  className="flex-1 px-4 py-3 rounded-xl bg-[#0A0A09] border border-[#2B2825] text-sm text-[#F4EBDD] placeholder:text-[#787166] focus:outline-none focus:border-[#E26D27]"
                />
                <button
                  type="submit"
                  className="min-h-[42px] px-4 rounded-xl bg-[#E26D27] text-[#0A0A09] font-semibold text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>Add</span>
                </button>
              </form>

              {friends.length === 0 ? (
                <div className="p-5 rounded-xl bg-[#0A0A09] border border-[#2B2825] text-center text-xs text-[#B6ABA0]">
                  No friends saved yet. Add friends by name or tap "Friend" inside any online room!
                </div>
              ) : (
                <div className="divide-y divide-[#2B2825] rounded-xl bg-[#0A0A09] border border-[#2B2825] max-h-[300px] overflow-y-auto">
                  {friends.map((fr) => {
                    const liveRoom = publicRooms.find(
                      (r) =>
                        r.hostName.toLowerCase() === fr.displayName.toLowerCase()
                    );
                    return (
                      <div
                        key={fr.id}
                        className="px-4 py-3 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#F4EBDD] truncate">
                            {fr.displayName}
                          </p>
                          <p className="text-xs text-[#B6ABA0]">
                            {liveRoom
                              ? `Hosting ${liveRoom.roomCode}`
                              : 'Saved friend'}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {liveRoom && (
                            <button
                              type="button"
                              onClick={() => {
                                const clean = onlineName.trim() || 'Naija Player';
                                savePlayerHandle(clean);
                                onJoinOnlineRoom(liveRoom.roomCode, clean, 'default');
                              }}
                              className="px-3 py-1.5 rounded-lg bg-[#E26D27] text-[#0A0A09] text-xs font-semibold cursor-pointer"
                            >
                              Join
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onRemoveFriend(fr.id)}
                            aria-label={`Remove ${fr.displayName}`}
                            className="p-1.5 rounded-lg text-[#787166] hover:text-[#FF7A66] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
