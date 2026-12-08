import {
  CategoryId,
  GameMode,
  GameSettings,
  Player,
  PlayerCardSecret,
  RoundResult,
  SeriesRivalryCallout,
  SeriesRivalrySummary,
  SeriesVoteSnapshot,
  SpecialRoleId,
  TriviaQuestion,
  VoteTally,
  WordEntry,
} from '../types/game';
import { getCategoryName, isWordGuessMatch } from '../data/wordBank';

// The Oniro only gets a loose nudge about the topic, never something that points at the word
const BROAD_HINTS: Record<string, string> = {
  naija_food: 'Something you can eat',
  music: 'Something to do with music',
  slangs_pidgin: 'Something people say',
  family_wahala: 'Something from family life',
  influencers: 'Someone people follow online',
  celebrities: 'Someone famous',
  brands: 'A name you see every day',
  politics: 'Someone in public life',
  festivals: 'A celebration',
  cities_places: 'A place in Naija',
  nollywood: 'Something from the movies',
  yoruba_nollywood: 'Something from the movies',
  pop_culture: 'Something from online',
  campus_life: 'Something from school life',
  sports: 'Something from sports',
  tradition_culture: 'Something from tradition',
  childhood_stories: 'Something from growing up',
  everyday_naija: 'Something from daily life',
};
export function getBroadHint(entry: { category: string }): string {
  return BROAD_HINTS[entry.category] || 'Something related to the word';
}

export function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function resolveImposterCount(
  playerCount: number,
  settings: GameSettings
): number {
  let requested = 1;
  switch (settings.imposterPreset) {
    case '1':
      requested = 1;
      break;
    case '2':
      requested = 2;
      break;
    case '3':
      requested = 3;
      break;
    case 'half':
      requested = Math.max(1, Math.floor(playerCount / 2));
      break;
    case 'custom':
      requested = settings.customImposterCount || 1;
      break;
  }

  if (settings.gameMode === 'double_wahala') {
    const minOniros = playerCount >= 4 ? 2 : 1;
    const maxOniros = Math.max(1, playerCount - 1);
    return Math.min(Math.max(requested, minOniros), maxOniros);
  }

  const maxSafe = playerCount >= 4 ? playerCount - 2 : Math.max(1, playerCount - 1);
  return Math.min(Math.max(1, requested), maxSafe);
}

export function getVotePickLimit(
  playerCount: number,
  settings: GameSettings
): number {
  if (settings.gameMode === 'na_who_sabi') return 1;
  const imposterCount = resolveImposterCount(playerCount, settings);
  return imposterCount >= 2 && playerCount >= 3 ? 2 : 1;
}

/**
 * Picks an unused word from the active category pool so words do not repeat.
 * Supports Family Wahala mode and host custom words/categories.
 */
export function pickWordForRound(
  wordBank: WordEntry[],
  settings: GameSettings,
  usedWordIds: string[] = []
): { word: WordEntry; nextUsedWordIds: string[] } {
  // Merge host custom words with base word bank without duplicates
  const mergedMap = new Map<string, WordEntry>();
  for (const w of wordBank) {
    mergedMap.set(w.id, w);
  }
  if (Array.isArray(settings.customWords)) {
    for (const cw of settings.customWords) {
      mergedMap.set(cw.id, cw);
    }
  }
  const activeWords = Array.from(mergedMap.values()).filter((w) => w.isActive);

  let targetCategories: CategoryId[] = settings.selectedCategories;
  if (settings.gameMode === 'family_wahala') {
    targetCategories = ['family_wahala'];
  } else if (settings.randomCategoryEachRound || targetCategories.length === 0) {
    const availableCats = Array.from(new Set(activeWords.map((w) => w.category)));
    const freshCats = availableCats.filter((cat) =>
      activeWords.some((w) => w.category === cat && !usedWordIds.includes(w.id))
    );
    const catPool = freshCats.length > 0 ? freshCats : availableCats;
    const randomCat =
      catPool[Math.floor(Math.random() * catPool.length)] || 'naija_food';
    targetCategories = [randomCat];
  }

  let pool = activeWords.filter((w) => targetCategories.includes(w.category));
  if (pool.length === 0) pool = activeWords;

  const freshPool = pool.filter((w) => !usedWordIds.includes(w.id));

  if (freshPool.length > 0) {
    const picked = freshPool[Math.floor(Math.random() * freshPool.length)];
    return {
      word: picked,
      nextUsedWordIds: [...usedWordIds, picked.id],
    };
  }

  // All words in this pool were already played — clear only this pool's IDs and pick fresh
  const poolIdSet = new Set(pool.map((w) => w.id));
  const remainingUsed = usedWordIds.filter((id) => !poolIdSet.has(id));
  const picked = pool[Math.floor(Math.random() * pool.length)];
  return {
    word: picked,
    nextUsedWordIds: [...remainingUsed, picked.id],
  };
}

export function pickTriviaQuestion(
  triviaBank: TriviaQuestion[],
  usedQuestionIds: string[] = []
): { question: TriviaQuestion; nextUsedIds: string[] } {
  const fresh = triviaBank.filter((q) => !usedQuestionIds.includes(q.id));
  const pool = fresh.length > 0 ? fresh : triviaBank;
  const picked = pool[Math.floor(Math.random() * pool.length)];
  const nextUsedIds =
    fresh.length > 0 ? [...usedQuestionIds, picked.id] : [picked.id];
  return { question: picked, nextUsedIds };
}

export function assignRoundCards(
  players: Player[],
  settings: GameSettings,
  wordEntry: WordEntry
): {
  assignments: Record<string, PlayerCardSecret>;
  oniroIds: string[];
  oddWordIds: string[];
  isAllOniroTwist: boolean;
  specialRolesMap: Record<string, SpecialRoleId>;
} {
  const activePlayers = players.filter((p) => !p.isSpectator);
  const playerIds = activePlayers.map((p) => p.id);
  const shuffledForRoles = shuffleArray(playerIds);

  // Surprise random twist (~15% chance in Classic, Double Wahala, or Family Wahala): EVERYBODY becomes the Oniro secretly!
  const shouldTriggerAllOniro =
    activePlayers.length >= 3 &&
    settings.allowAllOniroTwist !== false &&
    (settings.gameMode === 'classic' ||
      settings.gameMode === 'double_wahala' ||
      settings.gameMode === 'family_wahala') &&
    Math.random() < 0.15;

  const assignments: Record<string, PlayerCardSecret> = {};
  const oniroIds: string[] = [];
  const oddWordIds: string[] = [];
  const specialRolesMap: Record<string, SpecialRoleId> = {};

  if (shouldTriggerAllOniro) {
    for (const p of activePlayers) {
      oniroIds.push(p.id);
      assignments[p.id] = {
        playerId: p.id,
        role: 'oniro',
        word: null,
        hint: settings.imposterGetsHint ? getBroadHint(wordEntry) : null,
      };
    }
    return {
      assignments,
      oniroIds,
      oddWordIds,
      isAllOniroTwist: true,
      specialRolesMap,
    };
  }

  const imposterCount = resolveImposterCount(activePlayers.length, settings);
  const chosenIds = shuffledForRoles.slice(0, imposterCount);
  const normalPlayers = activePlayers.filter((p) => !chosenIds.includes(p.id));

  // Optional Special Roles for Normal Players
  if (
    settings.enableSpecialRoles &&
    settings.gameMode !== 'who_be_that' &&
    normalPlayers.length >= 2
  ) {
    const shuffledNormals = shuffleArray(normalPlayers);
    const availableRoles: SpecialRoleId[] = ['chairman', 'amebo', 'whistleblower'];
    shuffledNormals.slice(0, Math.min(3, shuffledNormals.length)).forEach((p, idx) => {
      specialRolesMap[p.id] = availableRoles[idx];
    });
  }

  if (settings.gameMode === 'who_be_that') {
    for (const p of activePlayers) {
      const isOdd = chosenIds.includes(p.id);
      if (isOdd) {
        oddWordIds.push(p.id);
        assignments[p.id] = {
          playerId: p.id,
          role: 'odd_word',
          word: wordEntry.relatedWord,
          hint: null,
        };
      } else {
        assignments[p.id] = {
          playerId: p.id,
          role: 'normal',
          word: wordEntry.word,
          hint: null,
        };
      }
    }
  } else {
    const allyNames = activePlayers
      .filter((p) => chosenIds.includes(p.id))
      .map((p) => p.displayName);

    for (const p of activePlayers) {
      const isOniro = chosenIds.includes(p.id);
      if (isOniro) {
        oniroIds.push(p.id);
        const otherAllies =
          settings.gameMode === 'double_wahala' && settings.knowEachOtherInDoubleWahala
            ? allyNames.filter((n) => n !== p.displayName)
            : undefined;
        assignments[p.id] = {
          playerId: p.id,
          role: 'oniro',
          word: null,
          hint: settings.imposterGetsHint ? getBroadHint(wordEntry) : null,
          allies: otherAllies,
        };
      } else {
        const sr = specialRolesMap[p.id] || null;
        let specialRoleTitle: string | null = null;
        let specialRoleNote: string | null = null;
        if (sr === 'chairman') {
          specialRoleTitle = 'Chairman (2x Vote)';
          specialRoleNote = 'Your vote counts double during accusations.';
        } else if (sr === 'amebo') {
          const otherTrusted = normalPlayers.find((np) => np.id !== p.id);
          specialRoleTitle = 'Amebo (Inside Scoop)';
          specialRoleNote = otherTrusted
            ? `Confirmed Squad Member: ${otherTrusted.displayName} is NOT Oniro.`
            : `Category: ${getCategoryName(wordEntry.category, settings.customCategories)}`;
        } else if (sr === 'whistleblower') {
          specialRoleTitle = 'Whistleblower (+2 Bonus)';
          specialRoleNote = 'Vote right for an Oniro to earn +2 extra points.';
        }
        assignments[p.id] = {
          playerId: p.id,
          role: 'normal',
          word: wordEntry.word,
          hint: null,
          specialRole: sr,
          specialRoleTitle,
          specialRoleNote,
        };
      }
    }
  }

  return {
    assignments,
    oniroIds,
    oddWordIds,
    isAllOniroTwist: false,
    specialRolesMap,
  };
}

export interface TallyOutcome {
  tallies: VoteTally[];
  topPlayerIds: string[];
  isTie: boolean;
  totalVotesCast: number;
  majorityReached: boolean;
}

export function normalizeVoteTargets(
  raw: string | string[] | undefined
): string[] {
  if (!raw) return [];
  const arr = Array.isArray(raw) ? raw : [raw];
  return Array.from(new Set(arr.filter((id) => typeof id === 'string' && id.length > 0)));
}

export function computeVoteTallies(
  players: Player[],
  votes: Record<string, string | string[]>,
  eligibleTargets?: string[],
  specialRolesMap: Record<string, SpecialRoleId> = {}
): TallyOutcome {
  const activePlayers = players.filter((p) => !p.isSpectator);
  const voterMap: Record<string, { voters: string[]; weight: number }> = {};
  for (const p of activePlayers) {
    if (!eligibleTargets || eligibleTargets.includes(p.id)) {
      voterMap[p.id] = { voters: [], weight: 0 };
    }
  }

  let totalVoterWeight = 0;
  for (const [voterId, rawTargets] of Object.entries(votes)) {
    const targets = normalizeVoteTargets(rawTargets).filter((tid) => Boolean(voterMap[tid]));
    if (targets.length === 0) continue;
    const voterName = activePlayers.find((p) => p.id === voterId)?.displayName || 'Player';
    const isChairman = specialRolesMap[voterId] === 'chairman';
    const weight = isChairman ? 2 : 1;
    totalVoterWeight += weight;

    for (const targetId of targets) {
      voterMap[targetId].voters.push(isChairman ? `${voterName} (2x)` : voterName);
      voterMap[targetId].weight += weight;
    }
  }

  const tallies: VoteTally[] = activePlayers
    .filter((p) => !eligibleTargets || eligibleTargets.includes(p.id))
    .map((p) => ({
      playerId: p.id,
      displayName: p.displayName,
      avatarId: p.avatarId,
      votesReceived: voterMap[p.id]?.weight || 0,
      voters: voterMap[p.id]?.voters || [],
    }))
    .sort((a, b) => b.votesReceived - a.votesReceived);

  const maxVotes = tallies.length > 0 ? tallies[0].votesReceived : 0;
  const topPlayerIds =
    maxVotes > 0
      ? tallies.filter((t) => t.votesReceived === maxVotes).map((t) => t.playerId)
      : [];

  const majorityReached =
    topPlayerIds.length === 1 &&
    totalVoterWeight > 0 &&
    maxVotes > totalVoterWeight / 2;

  return {
    tallies,
    topPlayerIds,
    isTie: topPlayerIds.length > 1,
    totalVotesCast: Object.keys(votes).length,
    majorityReached,
  };
}

export function computeSeriesRivalries(
  voteHistory: SeriesVoteSnapshot[],
  players: Player[],
  anonymousVoting = false
): SeriesRivalrySummary | undefined {
  if (!voteHistory || voteHistory.length === 0) return undefined;

  const activePlayers = players.filter((p) => !p.isSpectator);
  const nameOf = (id: string) =>
    activePlayers.find((p) => p.id === id)?.displayName || 'Player';

  const targetCounts: Record<string, number> = {};
  const pairCounts: Record<string, number> = {};
  const orderedRounds = [...voteHistory].sort((a, b) => a.roundNumber - b.roundNumber);

  for (const snap of orderedRounds) {
    for (const [voterId, rawTargets] of Object.entries(snap.votes || {})) {
      const targets = normalizeVoteTargets(rawTargets);
      for (const targetId of targets) {
        targetCounts[targetId] = (targetCounts[targetId] || 0) + 1;
        const pairKey = `${voterId}->${targetId}`;
        pairCounts[pairKey] = (pairCounts[pairKey] || 0) + 1;
      }
    }
  }

  let mostTargeted: SeriesRivalrySummary['mostTargeted'];
  for (const [playerId, accusations] of Object.entries(targetCounts)) {
    if (!mostTargeted || accusations > mostTargeted.accusations) {
      mostTargeted = {
        playerId,
        displayName: nameOf(playerId),
        accusations,
      };
    }
  }

  const callouts: SeriesRivalryCallout[] = [];
  if (mostTargeted && mostTargeted.accusations >= 2) {
    callouts.push({
      id: `heat-${mostTargeted.playerId}`,
      label: 'Public Enemy #1',
      detail: `${mostTargeted.displayName} took the most heat (${mostTargeted.accusations} accusations this series).`,
      count: mostTargeted.accusations,
    });
  }

  let topRivalry: SeriesRivalrySummary['topRivalry'];
  let mutualBeef: SeriesRivalrySummary['mutualBeef'];

  if (!anonymousVoting) {
    for (const [pairKey, times] of Object.entries(pairCounts)) {
      if (times < 2) continue;
      const [voterId, targetId] = pairKey.split('->');
      let maxStreak = 0;
      let currentStreak = 0;
      for (const snap of orderedRounds) {
        const targets = normalizeVoteTargets(snap.votes?.[voterId]);
        if (targets.includes(targetId)) {
          currentStreak += 1;
          if (currentStreak > maxStreak) maxStreak = currentStreak;
        } else {
          currentStreak = 0;
        }
      }
      if (
        !topRivalry ||
        maxStreak > topRivalry.consecutiveRounds ||
        (maxStreak === topRivalry.consecutiveRounds && times > topRivalry.times)
      ) {
        topRivalry = {
          voterId,
          voterName: nameOf(voterId),
          targetId,
          targetName: nameOf(targetId),
          times,
          consecutiveRounds: maxStreak,
        };
      }
    }

    if (topRivalry) {
      const detail =
        topRivalry.consecutiveRounds >= 2
          ? `${topRivalry.voterName} voted ${topRivalry.targetName} ${topRivalry.consecutiveRounds} rounds in a row.`
          : `${topRivalry.voterName} accused ${topRivalry.targetName} ${topRivalry.times} times this series.`;
      callouts.push({
        id: `rivalry-${topRivalry.voterId}-${topRivalry.targetId}`,
        label: 'Biggest Vendetta',
        detail,
        count: Math.max(topRivalry.consecutiveRounds, topRivalry.times),
      });
    }

    for (let i = 0; i < activePlayers.length; i++) {
      for (let j = i + 1; j < activePlayers.length; j++) {
        const a = activePlayers[i];
        const b = activePlayers[j];
        const aToB = pairCounts[`${a.id}->${b.id}`] || 0;
        const bToA = pairCounts[`${b.id}->${a.id}`] || 0;
        if (aToB >= 1 && bToA >= 1 && aToB + bToA >= 2) {
          const totalVotesBetween = aToB + bToA;
          if (!mutualBeef || totalVotesBetween > mutualBeef.totalVotesBetween) {
            mutualBeef = {
              playerAName: a.displayName,
              playerBName: b.displayName,
              totalVotesBetween,
            };
          }
        }
      }
    }

    if (mutualBeef) {
      callouts.push({
        id: `beef-${mutualBeef.playerAName}-${mutualBeef.playerBName}`,
        label: 'Mutual Suspicion',
        detail: `${mutualBeef.playerAName} & ${mutualBeef.playerBName} keep pointing fingers at each other (${mutualBeef.totalVotesBetween} votes exchanged).`,
        count: mutualBeef.totalVotesBetween,
      });
    }
  }

  return {
    roundsTracked: orderedRounds.length,
    mostTargeted,
    topRivalry,
    mutualBeef,
    callouts,
  };
}

export function evaluateRoundResult(params: {
  roundNumber: number;
  gameMode: GameMode;
  players: Player[];
  wordEntry: WordEntry;
  oniroIds: string[];
  oddWordIds: string[];
  votes: Record<string, string | string[]>;
  caughtPlayerId: string | null;
  caughtPlayerIds?: string[];
  finalGuessSubmitted: string | null;
  endedEarlyToVote: boolean;
  settings?: GameSettings;
  specialRolesMap?: Record<string, SpecialRoleId>;
  voteHistory?: SeriesVoteSnapshot[];
}): RoundResult {
  const {
    roundNumber,
    gameMode,
    players,
    wordEntry,
    oniroIds,
    oddWordIds,
    votes,
    caughtPlayerId,
    caughtPlayerIds,
    finalGuessSubmitted,
    endedEarlyToVote,
    settings,
    specialRolesMap = {},
    voteHistory,
  } = params;

  const rivalries = voteHistory
    ? computeSeriesRivalries(voteHistory, players, Boolean(settings?.anonymousVoting))
    : undefined;

  const resolvedCaughtIds =
    caughtPlayerIds && caughtPlayerIds.length > 0
      ? Array.from(new Set(caughtPlayerIds))
      : caughtPlayerId
      ? [caughtPlayerId]
      : [];
  const primaryCaughtId = caughtPlayerId ?? resolvedCaughtIds[0] ?? null;

  const activePlayers = players.filter((p) => !p.isSpectator);
  const { tallies } = computeVoteTallies(activePlayers, votes, undefined, specialRolesMap);
  const pointsAwarded: Record<string, number> = {};
  for (const p of activePlayers) pointsAwarded[p.id] = 0;

  const correctVoters: string[] = [];
  const incorrectVoters: string[] = [];
  const categoryName = getCategoryName(
    wordEntry.category,
    settings?.customCategories || []
  );

  // Surprise All-Oniro Twist Outcome
  const isAllOniroTwist =
    activePlayers.length > 0 && oniroIds.length === activePlayers.length;

  if (isAllOniroTwist) {
    const caughtPlayer = activePlayers.find((p) => p.id === primaryCaughtId);
    const guessCorrect =
      primaryCaughtId !== null && finalGuessSubmitted !== null
        ? isWordGuessMatch(finalGuessSubmitted, wordEntry)
        : null;

    if (guessCorrect && primaryCaughtId) {
      pointsAwarded[primaryCaughtId] += 5;
    } else {
      for (const p of activePlayers) {
        if (p.id !== primaryCaughtId) {
          pointsAwarded[p.id] += 2;
        }
      }
    }

    return {
      roundNumber,
      gameMode,
      secretWord: wordEntry.word,
      hint: wordEntry.hint,
      categoryName,
      winningSide: guessCorrect ? 'oniro' : 'players',
      isAllOniroTwist: true,
      headline: 'PLOT TWIST! EVERYBODY BE ONIRO!',
      subheadline:
        guessCorrect && caughtPlayer
          ? `Nobody had the word, yet ${caughtPlayer.displayName} guessed "${wordEntry.word}" from pure intuition!`
          : 'Nobody at the table got the secret word at all — pure bluffing and vibes from start to finish!',
      oniroIds,
      oddWordIds,
      caughtPlayerId: primaryCaughtId,
      caughtPlayerIds: resolvedCaughtIds,
      finalGuessSubmitted,
      finalGuessCorrect: guessCorrect,
      voteTallies: tallies,
      pointsAwarded,
      correctVoters: activePlayers.map((p) => p.id),
      incorrectVoters: [],
      endedEarlyToVote,
      anonymousVoting: settings?.anonymousVoting,
      rivalries,
    };
  }

  if (gameMode === 'who_be_that') {
    const hitOddIds = resolvedCaughtIds.filter((id) => oddWordIds.includes(id));
    const caughtOdd = hitOddIds.length > 0;
    const escapedOddIds = oddWordIds.filter((id) => !hitOddIds.includes(id));

    for (const p of activePlayers) {
      const votedTargets = normalizeVoteTargets(votes[p.id]);
      if (!oddWordIds.includes(p.id)) {
        const hits = votedTargets.filter((tid) => oddWordIds.includes(tid)).length;
        if (hits > 0) {
          pointsAwarded[p.id] += 3 * hits;
          correctVoters.push(p.id);
        } else if (votedTargets.length > 0) {
          incorrectVoters.push(p.id);
        }
        if (caughtOdd) pointsAwarded[p.id] += 2;
      }
    }
    if (!caughtOdd) {
      for (const oddId of oddWordIds) {
        pointsAwarded[oddId] += 5;
      }
    } else if (escapedOddIds.length > 0) {
      for (const oddId of escapedOddIds) {
        pointsAwarded[oddId] += 2;
      }
    }
    return {
      roundNumber,
      gameMode,
      secretWord: wordEntry.word,
      oddWord: wordEntry.relatedWord,
      hint: wordEntry.hint,
      categoryName,
      winningSide: caughtOdd ? 'players' : 'odd_one',
      headline: caughtOdd
        ? 'You too sabi this game!'
        : 'The Odd Player don blend in!',
      subheadline: caughtOdd
        ? `Sharp deduction! The odd word "${wordEntry.relatedWord}" couldn't hide from "${wordEntry.word}".`
        : `Wahala for who no sabi! Nobody spotted "${wordEntry.relatedWord}".`,
      oniroIds,
      oddWordIds,
      caughtPlayerId: hitOddIds[0] ?? primaryCaughtId,
      caughtPlayerIds: resolvedCaughtIds,
      finalGuessSubmitted: null,
      finalGuessCorrect: null,
      voteTallies: tallies,
      pointsAwarded,
      correctVoters,
      incorrectVoters,
      endedEarlyToVote,
      anonymousVoting: settings?.anonymousVoting,
      rivalries,
    };
  }

  // Classic, Double Wahala & Family Wahala
  const hitOniroIds = resolvedCaughtIds.filter((id) => oniroIds.includes(id));
  const uncaughtOniroIds = oniroIds.filter((id) => !hitOniroIds.includes(id));
  const caughtAnOniro = hitOniroIds.length > 0;
  const guessPlayerId = hitOniroIds[0] ?? primaryCaughtId;
  const guessCorrect =
    caughtAnOniro && finalGuessSubmitted !== null
      ? isWordGuessMatch(finalGuessSubmitted, wordEntry)
      : null;

  for (const p of activePlayers) {
    if (oniroIds.includes(p.id)) continue;
    const votedTargets = normalizeVoteTargets(votes[p.id]);
    const hits = votedTargets.filter((tid) => oniroIds.includes(tid)).length;
    if (hits > 0) {
      pointsAwarded[p.id] += 3 * hits;
      if (specialRolesMap[p.id] === 'whistleblower') {
        pointsAwarded[p.id] += 2;
      }
      correctVoters.push(p.id);
    } else if (votedTargets.length > 0) {
      incorrectVoters.push(p.id);
    }
    if (caughtAnOniro && !guessCorrect) {
      pointsAwarded[p.id] += 2;
    }
  }

  let winningSide: RoundResult['winningSide'] = 'players';
  let headline =
    oniroIds.length > 1 && uncaughtOniroIds.length === 0
      ? 'Omo! All Oniros don cast!'
      : 'Omo! You don cast!';
  let subheadline =
    oniroIds.length > 1 && uncaughtOniroIds.length === 0
      ? 'Sharp eyes! The squad caught every Oniro red-handed.'
      : 'You no fit deceive anybody! The squad caught the Oniro red-handed.';

  if (!caughtAnOniro) {
    winningSide = 'oniro';
    headline = 'YOU NO FIT CATCH ME!';
    subheadline =
      resolvedCaughtIds.length === 0
        ? 'No clear accusation stuck — the Oniro walked away clean!'
        : 'Wrong accusation! Wahala for who no sabi!';
    for (const oId of oniroIds) {
      pointsAwarded[oId] += 5;
    }
  } else if (guessCorrect) {
    winningSide = 'oniro';
    headline = 'Plot twist! The Oniro still steal the win!';
    subheadline = `Even after getting caught, they nailed "${wordEntry.word}" on the final guess!`;
    for (const oId of oniroIds) {
      pointsAwarded[oId] += oId === guessPlayerId ? 3 : 2;
    }
  } else if (uncaughtOniroIds.length > 0) {
    const caughtNames = hitOniroIds
      .map((id) => activePlayers.find((p) => p.id === id)?.displayName)
      .filter(Boolean)
      .join(' & ');
    const escapedNames = uncaughtOniroIds
      .map((id) => activePlayers.find((p) => p.id === id)?.displayName)
      .filter(Boolean)
      .join(' & ');
    headline = 'Omo! You cast one Oniro!';
    subheadline = `${caughtNames} got caught, while ${escapedNames} slipped past the table!`;
    for (const uId of uncaughtOniroIds) {
      pointsAwarded[uId] += 2;
    }
  }

  return {
    roundNumber,
    gameMode,
    secretWord: wordEntry.word,
    hint: wordEntry.hint,
    categoryName,
    winningSide,
    headline,
    subheadline,
    oniroIds,
    oddWordIds,
    caughtPlayerId: guessPlayerId,
    caughtPlayerIds: resolvedCaughtIds,
    finalGuessSubmitted,
    finalGuessCorrect: guessCorrect,
    voteTallies: tallies,
    pointsAwarded,
    correctVoters,
    incorrectVoters,
    endedEarlyToVote,
    anonymousVoting: settings?.anonymousVoting,
    specialRolesRevealed:
      Object.keys(specialRolesMap).length > 0 ? specialRolesMap : undefined,
    rivalries,
  };
}
