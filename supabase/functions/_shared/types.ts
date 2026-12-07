export type PlayEntryMode = 'pass_the_phone' | 'online';

export type GameMode =
  | 'classic'
  | 'double_wahala'
  | 'who_be_that'
  | 'family_wahala'
  | 'na_who_sabi';

export type GamePhase =
  | 'LOBBY'
  | 'PREPARING'
  | 'CARD_DISTRIBUTION'
  | 'CLUE_ROUND'
  | 'DISCUSSION'
  | 'VOTING'
  | 'FINAL_GUESS'
  | 'TRIVIA_QUESTION'
  | 'TRIVIA_REVEAL'
  | 'RESULTS';

export type RoundTimerSeconds = 180 | 300 | 360 | 0; // 3m, 5m, 6m, or No Timer
export type VotingTimerSeconds = 30 | 60 | 90 | 0;
export type TriviaTimerSeconds = 15 | 20 | 30;
export type FinalGuessSeconds = 30 | 45 | 60;
export type TotalRoundsOption = 1 | 3 | 5 | 7 | 0; // 0 = Endless

export type ImposterPreset =
  | '1'
  | '2'
  | '3'
  | 'half'
  | 'custom';

export type BuiltInCategoryId =
  | 'naija_food'
  | 'music'
  | 'slangs_pidgin'
  | 'family_wahala'
  | 'cities_places'
  | 'influencers'
  | 'celebrities'
  | 'brands'
  | 'politics'
  | 'festivals'
  | 'nollywood'
  | 'yoruba_nollywood'
  | 'pop_culture'
  | 'campus_life'
  | 'sports'
  | 'tradition_culture'
  | 'childhood_stories'
  | 'everyday_naija';

export type CategoryId = BuiltInCategoryId | (string & {});

export interface CategoryMeta {
  id: CategoryId;
  name: string;
  shortDesc: string;
  featured?: boolean;
  isCustom?: boolean;
}

export interface WordEntry {
  id: string;
  word: string;
  category: CategoryId;
  hint: string;
  relatedWord: string; // Used in "Who Be That?" mode
  alternativeSpellings?: string[];
  isActive: boolean;
  isCustom?: boolean;
}

export interface TriviaQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  category: string;
  explanation: string;
}

export type PlayerRole = 'normal' | 'oniro' | 'odd_word';
export type SpecialRoleId = 'chairman' | 'amebo' | 'whistleblower';

export interface Player {
  id: string;
  displayName: string;
  avatarId: string;
  isHost?: boolean;
  isConnected?: boolean;
  isSpectator?: boolean;
  seatRequested?: boolean;
  queuedAsPlayer?: boolean;
  supportingPlayerId?: string;
  supportingPlayerName?: string;
  score: number;
  gamesPlayed: number;
  wins: number;
}

export interface PlayerCardSecret {
  playerId: string;
  role: PlayerRole;
  word: string | null; // null when Oniro
  hint: string | null; // Category hint for Oniro when imposterGetsHint is true
  allies?: string[]; // Optional ally names if Double Wahala ally visibility is enabled
  specialRole?: SpecialRoleId | null;
  specialRoleTitle?: string | null;
  specialRoleNote?: string | null;
}

export interface GameSettings {
  gameMode: GameMode;
  imposterPreset: ImposterPreset;
  customImposterCount: number;
  imposterGetsHint: boolean;
  allowAllOniroTwist: boolean;
  knowEachOtherInDoubleWahala: boolean;
  selectedCategories: CategoryId[];
  randomCategoryEachRound: boolean;
  roundTimerSeconds: RoundTimerSeconds;
  votingTimerSeconds: VotingTimerSeconds;
  tieBreakRule: 'revote' | 'random';
  soundEnabled: boolean;
  // Personalisation & Custom Rules
  totalRounds: TotalRoundsOption;
  votingRule: 'plurality' | 'majority';
  anonymousVoting: boolean;
  finalGuessEnabled: boolean;
  finalGuessSeconds: FinalGuessSeconds;
  enableSpecialRoles: boolean;
  triviaTimerSeconds: TriviaTimerSeconds;
  customCategories?: CategoryMeta[];
  customWords?: WordEntry[];
}

export interface VoteTally {
  playerId: string;
  displayName: string;
  avatarId: string;
  votesReceived: number;
  voters: string[];
}

export interface SeriesVoteSnapshot {
  roundNumber: number;
  votes: Record<string, string[]>;
}

export interface SeriesRivalryCallout {
  id: string;
  label: string;
  detail: string;
  count: number;
}

export interface SeriesRivalrySummary {
  roundsTracked: number;
  mostTargeted?: {
    playerId: string;
    displayName: string;
    accusations: number;
  };
  topRivalry?: {
    voterId: string;
    voterName: string;
    targetId: string;
    targetName: string;
    times: number;
    consecutiveRounds: number;
  };
  mutualBeef?: {
    playerAName: string;
    playerBName: string;
    totalVotesBetween: number;
  };
  callouts: SeriesRivalryCallout[];
}

export interface RoundResult {
  roundNumber: number;
  gameMode: GameMode;
  secretWord: string;
  oddWord?: string;
  hint: string;
  categoryName: string;
  winningSide: 'players' | 'oniro' | 'odd_one';
  isAllOniroTwist?: boolean;
  headline: string;
  subheadline: string;
  oniroIds: string[];
  oddWordIds: string[];
  caughtPlayerId: string | null;
  caughtPlayerIds?: string[];
  finalGuessSubmitted: string | null;
  finalGuessCorrect: boolean | null;
  voteTallies: VoteTally[];
  pointsAwarded: Record<string, number>;
  correctVoters: string[];
  incorrectVoters: string[];
  endedEarlyToVote: boolean;
  anonymousVoting?: boolean;
  specialRolesRevealed?: Record<string, SpecialRoleId>;
  rivalries?: SeriesRivalrySummary;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  timestamp: number;
  isSystem?: boolean;
}

export interface EmojiReactionEvent {
  id: string;
  senderId: string;
  senderName: string;
  emoji: string;
  timestamp: number;
}

export interface PublicRoomSummary {
  roomCode: string;
  roomName: string;
  hostName: string;
  gameMode: GameMode;
  playerCount: number;
  spectatorCount: number;
  phase: GamePhase;
}

export interface FriendEntry {
  id: string;
  displayName: string;
  note?: string;
  addedAt: string;
}

export interface AchievementBadge {
  id: string;
  title: string;
  description: string;
  unlockedAt: string;
}

export interface GameHistoryRecord {
  id: string;
  playedAt: string;
  mode: GameMode;
  playType: PlayEntryMode;
  secretWord: string;
  winningSide: RoundResult['winningSide'];
  headline: string;
  playerCount: number;
  topScorer: string;
}

export interface LocalProfileStats {
  totalGames: number;
  totalWins: number;
  totalLosses: number;
  modeWins: Record<GameMode, number>;
  leaderboard: Record<
    string,
    {
      displayName: string;
      avatarId: string;
      points: number;
      wins: number;
      gamesPlayed: number;
    }
  >;
  achievements: AchievementBadge[];
  history: GameHistoryRecord[];
}
