import {
  AchievementBadge,
  CategoryId,
  CategoryMeta,
  FriendEntry,
  GameHistoryRecord,
  LocalProfileStats,
  Player,
  RoundResult,
} from '../types/game';

const STATS_KEY = 'oniro_local_stats_v1';
const CUSTOM_WORDS_KEY = 'oniro_custom_words_v1';
const CUSTOM_CATEGORIES_KEY = 'oniro_custom_categories_v1';
const FAVORITE_CATEGORIES_KEY = 'oniro_favorite_categories_v1';
const USED_WORD_IDS_KEY = 'oniro_used_word_ids_v1';
const FRIENDS_KEY = 'oniro_friends_v1';
const PLAYER_HANDLE_KEY = 'oniro_player_handle_v1';

const DEFAULT_STATS: LocalProfileStats = {
  totalGames: 0,
  totalWins: 0,
  totalLosses: 0,
  modeWins: {
    classic: 0,
    double_wahala: 0,
    who_be_that: 0,
    family_wahala: 0,
    na_who_sabi: 0,
  },
  leaderboard: {},
  achievements: [],
  history: [],
};

export function loadLocalStats(): LocalProfileStats {
  try {
    const raw = localStorage.getItem(STATS_KEY);
    if (!raw) return DEFAULT_STATS;
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_STATS,
      ...parsed,
      modeWins: { ...DEFAULT_STATS.modeWins, ...(parsed.modeWins || {}) },
    };
  } catch {
    return DEFAULT_STATS;
  }
}

export function saveRoundToStats(
  result: RoundResult,
  players: Player[],
  playType: 'pass_the_phone' | 'online'
): LocalProfileStats {
  const stats = loadLocalStats();
  stats.totalGames += 1;

  if (result.winningSide === 'players') {
    stats.totalWins += 1;
    stats.modeWins[result.gameMode] = (stats.modeWins[result.gameMode] || 0) + 1;
  } else {
    stats.totalLosses += 1;
  }

  const activePlayers = players.filter((p) => !p.isSpectator);
  let topScorerName = activePlayers[0]?.displayName || 'Squad';
  let topScore = -1;

  for (const p of activePlayers) {
    const pts = result.pointsAwarded[p.id] || 0;
    const key = p.displayName.toLowerCase().trim();
    const existing = stats.leaderboard[key] || {
      displayName: p.displayName,
      avatarId: p.avatarId,
      points: 0,
      wins: 0,
      gamesPlayed: 0,
    };

    const isOniro = result.oniroIds.includes(p.id);
    const isOdd = result.oddWordIds.includes(p.id);
    const won = result.isAllOniroTwist
      ? result.finalGuessCorrect
        ? result.caughtPlayerId === p.id
        : result.caughtPlayerId !== p.id
      : (result.winningSide === 'players' && !isOniro && !isOdd) ||
        (result.winningSide === 'oniro' && isOniro) ||
        (result.winningSide === 'odd_one' && isOdd);

    stats.leaderboard[key] = {
      displayName: p.displayName,
      avatarId: p.avatarId,
      points: existing.points + pts,
      wins: existing.wins + (won ? 1 : 0),
      gamesPlayed: existing.gamesPlayed + 1,
    };

    if (pts > topScore) {
      topScore = pts;
      topScorerName = p.displayName;
    }
  }

  const record: GameHistoryRecord = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    playedAt: new Date().toISOString(),
    mode: result.gameMode,
    playType,
    secretWord: result.secretWord,
    winningSide: result.winningSide,
    headline: result.headline,
    playerCount: activePlayers.length,
    topScorer: topScorerName,
  };
  stats.history = [record, ...stats.history].slice(0, 25);

  const unlock = (id: string, title: string, description: string) => {
    if (!stats.achievements.some((a) => a.id === id)) {
      const badge: AchievementBadge = {
        id,
        title,
        description,
        unlockedAt: new Date().toISOString(),
      };
      stats.achievements.push(badge);
    }
  };

  if (stats.totalGames >= 1) {
    unlock('first_wahala', 'Wahala Starter', 'Completed your very first ONIRO round.');
  }
  if (result.finalGuessCorrect) {
    unlock('master_escape', 'Omo Smooth Criminal', 'An Oniro got caught and still guessed the exact secret word.');
  }
  if (result.isAllOniroTwist) {
    unlock('all_oniro_twist', 'Everybody Dey Bluff', 'Survived a surprise round where everyone was secretly Oniro.');
  }
  if (activePlayers.length >= 6) {
    unlock('owambe_table', 'Owambe Table', 'Played a full party round with 6 or more players.');
  }
  if (stats.totalGames >= 5) {
    unlock('sabi_chief', 'Certified Sabi Chief', 'Played 5+ rounds of ONIRO with the squad.');
  }

  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(stats));
  } catch {
    // ignore
  }
  return stats;
}

export function clearLocalStats(): LocalProfileStats {
  try {
    localStorage.removeItem(STATS_KEY);
  } catch {
    // ignore
  }
  return DEFAULT_STATS;
}

export function loadLocalCustomWords<T>(): T[] {
  try {
    const raw = localStorage.getItem(CUSTOM_WORDS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveLocalCustomWords<T>(words: T[]) {
  try {
    localStorage.setItem(CUSTOM_WORDS_KEY, JSON.stringify(words));
  } catch {
    // ignore
  }
}

export function loadCustomCategories(): CategoryMeta[] {
  try {
    const raw = localStorage.getItem(CUSTOM_CATEGORIES_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveCustomCategories(cats: CategoryMeta[]) {
  try {
    localStorage.setItem(CUSTOM_CATEGORIES_KEY, JSON.stringify(cats));
  } catch {
    // ignore
  }
}

export function loadFavoriteCategories(): CategoryId[] {
  try {
    const raw = localStorage.getItem(FAVORITE_CATEGORIES_KEY);
    return raw ? JSON.parse(raw) : ['naija_food', 'slangs_pidgin', 'family_wahala'];
  } catch {
    return ['naija_food', 'slangs_pidgin', 'family_wahala'];
  }
}

export function saveFavoriteCategories(ids: CategoryId[]) {
  try {
    localStorage.setItem(FAVORITE_CATEGORIES_KEY, JSON.stringify(ids));
  } catch {
    // ignore
  }
}

export function loadUsedWordIds(): string[] {
  try {
    const raw = localStorage.getItem(USED_WORD_IDS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveUsedWordIds(ids: string[]) {
  try {
    localStorage.setItem(USED_WORD_IDS_KEY, JSON.stringify(ids));
  } catch {
    // ignore
  }
}

export function loadFriendsList(): FriendEntry[] {
  try {
    const raw = localStorage.getItem(FRIENDS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveFriendsList(friends: FriendEntry[]) {
  try {
    localStorage.setItem(FRIENDS_KEY, JSON.stringify(friends));
  } catch {
    // ignore
  }
}

export function loadPlayerHandle(): string {
  try {
    return localStorage.getItem(PLAYER_HANDLE_KEY) || '';
  } catch {
    return '';
  }
}

export function savePlayerHandle(name: string) {
  try {
    localStorage.setItem(PLAYER_HANDLE_KEY, name);
  } catch {
    // ignore
  }
}
