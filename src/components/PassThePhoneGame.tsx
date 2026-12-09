import Wordmark from './Wordmark';
import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowLeft, Check, Flag, Pause, Play, RotateCcw, Settings, Trophy, Volume2, VolumeX } from 'lucide-react';
import { TRIVIA_BANK } from '../data/triviaBank';
import { getCategoryName } from '../data/wordBank';
import {
  assignRoundCards,
  evaluateRoundResult,
  getVotePickLimit,
  pickTriviaQuestion,
  pickWordForRound,
} from '../engine/gameEngine';
import {
  GamePhase,
  GameSettings,
  Player,
  PlayerCardSecret,
  RoundResult,
  SeriesVoteSnapshot,
  SpecialRoleId,
  TriviaQuestion,
  WordEntry,
} from '../types/game';
import { haptics } from '../utils/haptics';
import { soundFX } from '../utils/sound';
import { loadUsedWordIds, saveUsedWordIds } from '../utils/storage';
import { CountdownRing } from './CountdownRing';
import { RoundResultsView } from './RoundResultsView';

interface PassThePhoneGameProps {
  players: Player[];
  settings: GameSettings;
  wordBank: WordEntry[];
  onUpdatePlayers: (players: Player[]) => void;
  onUpdateSettings: (settings: GameSettings) => void;
  onOpenSettings: () => void;
  onRoundComplete: (result: RoundResult, updatedPlayers: Player[]) => void;
  onExitToSetup: () => void;
}

export const PassThePhoneGame: React.FC<PassThePhoneGameProps> = ({
  players,
  settings,
  wordBank,
  onUpdatePlayers,
  onUpdateSettings,
  onOpenSettings,
  onRoundComplete,
  onExitToSetup,
}) => {
  const isTriviaMode = settings.gameMode === 'na_who_sabi';
  const [roundNumber, setRoundNumber] = useState(1);
  const [phase, setPhase] = useState<GamePhase>('PREPARING');
  const [usedWordIds, setUsedWordIds] = useState<string[]>(() => loadUsedWordIds());
  const [usedTriviaIds, setUsedTriviaIds] = useState<string[]>([]);

  // Round secrets (Deduction modes)
  const [currentWord, setCurrentWord] = useState<WordEntry>(() => wordBank[0]);
  const [assignments, setAssignments] = useState<Record<string, PlayerCardSecret>>({});
  const [oniroIds, setOniroIds] = useState<string[]>([]);
  const [oddWordIds, setOddWordIds] = useState<string[]>([]);
  const [specialRolesMap, setSpecialRolesMap] = useState<Record<string, SpecialRoleId>>({});

  // Trivia mode state (Na Who Sabi?)
  const [triviaTurnIndex, setTriviaTurnIndex] = useState(0);
  const [triviaQuestion, setTriviaQuestion] = useState<TriviaQuestion>(TRIVIA_BANK[0]);
  const [triviaSelectedOption, setTriviaSelectedOption] = useState<number | null>(null);
  const [triviaTurnStarted, setTriviaTurnStarted] = useState(false);
  const [triviaTimeLeft, setTriviaTimeLeft] = useState<number>(
    settings.triviaTimerSeconds || 20
  );
  const [triviaPointsThisRound, setTriviaPointsThisRound] = useState<Record<string, number>>({});

  // Card Distribution Privacy State
  const [distIndex, setDistIndex] = useState(0);
  const [isHoldingCard, setIsHoldingCard] = useState(false);
  const [hasPeekedCard, setHasPeekedCard] = useState(false);
  const [allCardsDistributed, setAllCardsDistributed] = useState(false);

  // Discussion Timer State
  const [remainingSeconds, setRemainingSeconds] = useState<number>(
    settings.roundTimerSeconds
  );
  const [isPaused, setIsPaused] = useState(false);
  const [endedEarlyToVote, setEndedEarlyToVote] = useState(false);

  // Out-Loud Voting State
  const [selectedSuspectIds, setSelectedSuspectIds] = useState<string[]>([]);
  const [wrongAccusedPlayerIds, setWrongAccusedPlayerIds] = useState<string[]>([]);
  const [missedTimedOut, setMissedTimedOut] = useState(false);
  const [extraRoundsUsed, setExtraRoundsUsed] = useState(0);
  const [votes, setVotes] = useState<Record<string, string[]>>({});
  const [voteRemainingSeconds, setVoteRemainingSeconds] = useState<number>(
    settings.votingTimerSeconds
  );

  // Final Guess & Results
  const [caughtPlayerId, setCaughtPlayerId] = useState<string | null>(null);
  const [caughtPlayerIds, setCaughtPlayerIds] = useState<string[]>([]);
  const [finalGuessInput, setFinalGuessInput] = useState('');
  const [finalGuessRemaining, setFinalGuessRemaining] = useState<number>(
    settings.finalGuessSeconds || 45
  );
  const [roundResult, setRoundResult] = useState<RoundResult | null>(null);
  const [seriesVoteHistory, setSeriesVoteHistory] = useState<SeriesVoteSnapshot[]>([]);

  const warnedRef = useRef(false);

  const prepareNewRound = (nextRoundNum: number, prevUsedIds: string[]) => {
    soundFX.stopVotingTick();
    if (nextRoundNum === 1) {
      setSeriesVoteHistory([]);
    }
    if (isTriviaMode) {
      const { question, nextUsedIds } = pickTriviaQuestion(TRIVIA_BANK, usedTriviaIds);
      setRoundNumber(nextRoundNum);
      setUsedTriviaIds(nextUsedIds);
      setTriviaQuestion(question);
      setTriviaTurnIndex(0);
      setTriviaTurnStarted(false);
      setTriviaSelectedOption(null);
      setTriviaTimeLeft(settings.triviaTimerSeconds || 20);
      setTriviaPointsThisRound({});
      setPhase('PREPARING');
      return;
    }

    const { word: picked, nextUsedWordIds } = pickWordForRound(
      wordBank,
      settings,
      prevUsedIds
    );
    saveUsedWordIds(nextUsedWordIds);

    const {
      assignments: nextAssignments,
      oniroIds: nextOniros,
      oddWordIds: nextOdds,
      specialRolesMap: nextSpecialRoles,
    } = assignRoundCards(players, settings, picked);

    setRoundNumber(nextRoundNum);
    setCurrentWord(picked);
    setUsedWordIds(nextUsedWordIds);
    setAssignments(nextAssignments);
    setOniroIds(nextOniros);
    setOddWordIds(nextOdds);
    setSpecialRolesMap(nextSpecialRoles);

    setDistIndex(0);
    setIsHoldingCard(false);
    setHasPeekedCard(false);
    setAllCardsDistributed(false);
    setRemainingSeconds(settings.roundTimerSeconds);
    setIsPaused(false);
    setEndedEarlyToVote(false);
    setSelectedSuspectIds([]);
    setWrongAccusedPlayerIds([]);
    setMissedTimedOut(false);
    setExtraRoundsUsed(0);
    setVotes({});
    setVoteRemainingSeconds(settings.votingTimerSeconds);
    setCaughtPlayerId(null);
    setCaughtPlayerIds([]);
    setFinalGuessInput('');
    setFinalGuessRemaining(settings.finalGuessSeconds || 45);
    setRoundResult(null);
    warnedRef.current = false;
    setPhase('PREPARING');
  };

  useEffect(() => {
    prepareNewRound(1, loadUsedWordIds());
    return () => {
      soundFX.stopVotingTick();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Discussion Round Timer Effect
  useEffect(() => {
    if (
      phase !== 'DISCUSSION' ||
      settings.roundTimerSeconds === 0 ||
      isPaused
    ) {
      return;
    }

    const timer = setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 11 && prev > 1 && !warnedRef.current) {
          warnedRef.current = true;
          if (settings.soundEnabled) soundFX.playTimerWarning();
        }
        if (prev <= 1) {
          clearInterval(timer);
          if (settings.soundEnabled) soundFX.playTimerExpired();
          haptics.timerExpired();
          enterVotingPhase(false);
          return 0;
        }
        const next = prev - 1;
        if (next <= 5 && next >= 1) {
          haptics.countdownTick(next);
        }
        return next;
      });
    }, 1000);

    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, isPaused, settings.roundTimerSeconds, settings.soundEnabled]);

  // Voting Timer + Suspenseful Ticking Effect
  useEffect(() => {
    if (phase !== 'VOTING' || wrongAccusedPlayerIds.length > 0 || missedTimedOut) {
      soundFX.stopVotingTick();
      return;
    }

    if (settings.soundEnabled) {
      soundFX.startVotingTick();
    }

    if (settings.votingTimerSeconds === 0) {
      return () => soundFX.stopVotingTick();
    }

    const timer = setInterval(() => {
      setVoteRemainingSeconds((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          soundFX.stopVotingTick();
          if (settings.soundEnabled) soundFX.playTimerExpired();
          haptics.timerExpired();
          if (selectedSuspectIds.length > 0) {
            handleLockOutLoudAccusation(selectedSuspectIds);
          } else {
            if (settings.soundEnabled) soundFX.playOniroMiss();
            setMissedTimedOut(true);
          }
          return 0;
        }
        const next = prev - 1;
        if (next <= 5 && next >= 1) {
          haptics.countdownTick(next);
        }
        return next;
      });
    }, 1000);

    return () => {
      clearInterval(timer);
      soundFX.stopVotingTick();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, wrongAccusedPlayerIds.length, missedTimedOut, selectedSuspectIds, settings.votingTimerSeconds, settings.soundEnabled]);

  // Final Guess Timer Effect
  useEffect(() => {
    if (phase !== 'FINAL_GUESS') return;
    const timer = setInterval(() => {
      setFinalGuessRemaining((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          if (settings.soundEnabled) soundFX.playTimerExpired();
          haptics.timerExpired();
          completeRound(caughtPlayerId, caughtPlayerIds, votes, finalGuessInput.trim());
          return 0;
        }
        const next = prev - 1;
        if (next <= 5 && next >= 1) {
          haptics.countdownTick(next);
        }
        return next;
      });
    }, 1000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, caughtPlayerId, caughtPlayerIds, votes, finalGuessInput]);

  // Trivia Countdown Timer Effect (Na Who Sabi?)
  useEffect(() => {
    if (phase !== 'TRIVIA_QUESTION' || !triviaTurnStarted) return;
    const timer = setInterval(() => {
      setTriviaTimeLeft((prev) => {
        if (prev <= 4 && prev > 1 && settings.soundEnabled) {
          soundFX.playVotingTick(true);
        }
        if (prev <= 1) {
          clearInterval(timer);
          if (settings.soundEnabled) soundFX.playTimerExpired();
          haptics.timerExpired();
          handleSelectTriviaOption(-1);
          return 0;
        }
        const next = prev - 1;
        if (next <= 5 && next >= 1) {
          haptics.countdownTick(next);
        }
        return next;
      });
    }, 1000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, triviaTurnStarted, triviaTurnIndex]);

  const handleSelectTriviaOption = (optionIdx: number) => {
    if (phase !== 'TRIVIA_QUESTION') return;
    const currentPlayer = players[triviaTurnIndex];
    if (!currentPlayer) return;

    const isCorrect = optionIdx === triviaQuestion.correctIndex;
    if (optionIdx >= 0) {
      haptics.voteLock();
    }
    if (settings.soundEnabled) {
      if (isCorrect) soundFX.playTriviaCorrect();
      else soundFX.playTriviaWrong();
    }

    const earned = isCorrect ? 3 + (triviaTimeLeft >= 10 ? 1 : 0) : 0;
    setTriviaSelectedOption(optionIdx);
    if (earned > 0) {
      setTriviaPointsThisRound((prev) => ({
        ...prev,
        [currentPlayer.id]: (prev[currentPlayer.id] || 0) + earned,
      }));
      onUpdatePlayers(
        players.map((p) =>
          p.id === currentPlayer.id
            ? { ...p, score: p.score + earned, gamesPlayed: p.gamesPlayed + 1 }
            : p
        )
      );
    } else {
      onUpdatePlayers(
        players.map((p) =>
          p.id === currentPlayer.id ? { ...p, gamesPlayed: p.gamesPlayed + 1 } : p
        )
      );
    }
    setPhase('TRIVIA_REVEAL');
  };

  const handleTriviaNextPlayer = () => {
    if (settings.soundEnabled) soundFX.playHandover();
    if (triviaTurnIndex + 1 < players.length) {
      const { question, nextUsedIds } = pickTriviaQuestion(TRIVIA_BANK, usedTriviaIds);
      setUsedTriviaIds(nextUsedIds);
      setTriviaQuestion(question);
      setTriviaTurnIndex((i) => i + 1);
      setTriviaTurnStarted(false);
      setTriviaSelectedOption(null);
      setTriviaTimeLeft(settings.triviaTimerSeconds || 20);
      setPhase('TRIVIA_QUESTION');
    } else {
      if (settings.soundEnabled) soundFX.playVictory();
      setPhase('RESULTS');
    }
  };

  const enterVotingPhase = (wasEndedEarly: boolean) => {
    setEndedEarlyToVote(wasEndedEarly);
    setVotes({});
    setSelectedSuspectIds([]);
    setWrongAccusedPlayerIds([]);
    setMissedTimedOut(false);
    setVoteRemainingSeconds(settings.votingTimerSeconds);
    setPhase('VOTING');
  };

  const startHoldingCard = () => {
    if (!isHoldingCard) {
      if (settings.soundEnabled) {
        soundFX.playCardReveal();
      }
      haptics.cardPeek();
    }
    setIsHoldingCard(true);
    setHasPeekedCard(true);
  };

  const stopHoldingCard = () => {
    setIsHoldingCard(false);
  };

  const handleHideAndPass = () => {
    if (settings.soundEnabled) soundFX.playHandover();
    setIsHoldingCard(false);
    setHasPeekedCard(false);
    if (distIndex + 1 < players.length) {
      setDistIndex((i) => i + 1);
    } else {
      setAllCardsDistributed(true);
    }
  };

  const handleStartRoundDiscussion = () => {
    warnedRef.current = false;
    setRemainingSeconds(settings.roundTimerSeconds);
    setIsPaused(false);
    setPhase('DISCUSSION');
  };

  const buildSquadVotesForSuspects = (
    suspectIds: string[]
  ): Record<string, string[]> => {
    const squadVotes: Record<string, string[]> = {};
    for (const p of players) {
      const targets = suspectIds.filter((sid) => sid !== p.id);
      if (targets.length > 0) {
        squadVotes[p.id] = targets;
      }
    }
    return squadVotes;
  };

  const handleLockOutLoudAccusation = (suspectIds: string[]) => {
    const uniqueSuspects = Array.from(new Set(suspectIds)).filter(Boolean);
    if (uniqueSuspects.length === 0) return;
    soundFX.stopVotingTick();
    haptics.voteLock();
    const squadVotes = buildSquadVotesForSuspects(uniqueSuspects);
    setVotes(squadVotes);

    const isAllOniro = oniroIds.length === players.length && players.length > 0;
    const hitIds = isAllOniro
      ? uniqueSuspects
      : uniqueSuspects.filter(
          (id) => oniroIds.includes(id) || oddWordIds.includes(id)
        );

    if (hitIds.length > 0) {
      if (settings.soundEnabled) soundFX.playVoteCast();
      setWrongAccusedPlayerIds([]);
      setMissedTimedOut(false);
      proceedAfterVoteTarget(uniqueSuspects, hitIds, squadVotes);
    } else {
      if (settings.soundEnabled) soundFX.playOniroMiss();
      setWrongAccusedPlayerIds(uniqueSuspects);
      setMissedTimedOut(false);
    }
  };

  const handlePlayOneMoreRound = () => {
    warnedRef.current = false;
    setExtraRoundsUsed((n) => n + 1);
    setWrongAccusedPlayerIds([]);
    setMissedTimedOut(false);
    setSelectedSuspectIds([]);
    setVotes({});
    setRemainingSeconds(settings.roundTimerSeconds);
    setIsPaused(false);
    setPhase('DISCUSSION');
  };

  const handleRevealOniroAfterMiss = () => {
    const finalVotes =
      wrongAccusedPlayerIds.length > 0
        ? buildSquadVotesForSuspects(wrongAccusedPlayerIds)
        : {};
    completeRound(
      wrongAccusedPlayerIds[0] ?? null,
      wrongAccusedPlayerIds,
      finalVotes,
      null
    );
  };

  const proceedAfterVoteTarget = (
    suspectIds: string[],
    hitIds: string[],
    finalVotes: Record<string, string[]>
  ) => {
    const primarySuspect = hitIds[0] ?? suspectIds[0] ?? null;
    setCaughtPlayerIds(suspectIds);
    setCaughtPlayerId(primarySuspect);
    const isOniroCaught =
      primarySuspect !== null &&
      oniroIds.includes(primarySuspect) &&
      settings.finalGuessEnabled !== false &&
      (settings.gameMode === 'classic' ||
        settings.gameMode === 'double_wahala' ||
        settings.gameMode === 'family_wahala');

    if (isOniroCaught) {
      if (settings.soundEnabled) soundFX.playVoteCast();
      setFinalGuessRemaining(settings.finalGuessSeconds || 45);
      setPhase('FINAL_GUESS');
    } else {
      completeRound(primarySuspect, suspectIds, finalVotes, null);
    }
  };

  const completeRound = (
    caughtId: string | null,
    allCaughtIds: string[],
    finalVotes: Record<string, string[]>,
    guessSubmitted: string | null
  ) => {
    soundFX.stopVotingTick();
    const nextVoteHistory: SeriesVoteSnapshot[] = [
      ...seriesVoteHistory,
      { roundNumber, votes: finalVotes },
    ];
    setSeriesVoteHistory(nextVoteHistory);
    const result = evaluateRoundResult({
      roundNumber,
      gameMode: settings.gameMode,
      players,
      wordEntry: currentWord,
      oniroIds,
      oddWordIds,
      votes: finalVotes,
      caughtPlayerId: caughtId,
      caughtPlayerIds: allCaughtIds,
      finalGuessSubmitted: guessSubmitted,
      endedEarlyToVote,
      settings,
      specialRolesMap,
      voteHistory: nextVoteHistory,
    });

    const updatedPlayers = players.map((p) => {
      const pts = result.pointsAwarded[p.id] || 0;
      const isOniro = oniroIds.includes(p.id);
      const isOdd = oddWordIds.includes(p.id);
      const won = result.isAllOniroTwist
        ? result.finalGuessCorrect
          ? result.caughtPlayerId === p.id
          : result.caughtPlayerId !== p.id
        : (result.winningSide === 'players' && !isOniro && !isOdd) ||
          (result.winningSide === 'oniro' && isOniro) ||
          (result.winningSide === 'odd_one' && isOdd);

      return {
        ...p,
        score: p.score + pts,
        gamesPlayed: p.gamesPlayed + 1,
        wins: p.wins + (won ? 1 : 0),
      };
    });

    if (settings.soundEnabled) {
      if (result.winningSide === 'players') {
        soundFX.playVictory();
      } else {
        soundFX.playOniroWins();
      }
    }

    onUpdatePlayers(updatedPlayers);
    onRoundComplete(result, updatedPlayers);
    setRoundResult(result);
    setPhase('RESULTS');
  };

  const votePickLimit = getVotePickLimit(players.length, settings);
  const currentDistPlayer = players[distIndex];
  const currentSecret = currentDistPlayer
    ? assignments[currentDistPlayer.id]
    : null;
  const wrongAccusedPlayers = players.filter((p) =>
    wrongAccusedPlayerIds.includes(p.id)
  );
  const selectedSuspectPlayers = players.filter((p) =>
    selectedSuspectIds.includes(p.id)
  );
  const caughtPlayer = players.find((p) => p.id === caughtPlayerId);
  const currentTriviaPlayer = players[triviaTurnIndex];
  const isSeriesComplete =
    settings.totalRounds > 0 && roundNumber >= settings.totalRounds;

  return (
    <div className="min-h-screen bg-[#0A0A09] text-[#F4EBDD] pb-16">
      {/* Compact Game Top Bar */}
      <header className="sticky top-0 z-30 bg-[#0A0A09]/90 backdrop-blur-md border-b border-[#2B2825]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <button
            onClick={() => {
              soundFX.stopVotingTick();
              onExitToSetup();
            }}
            className="min-h-[40px] px-3 rounded-lg text-sm text-[#B6ABA0] hover:text-[#F4EBDD] flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Exit</span>
          </button>

          <div className="text-center">
            <span className="font-display font-semibold text-base text-[#F4EBDD]">
              <Wordmark />
            </span>
            <span className="text-xs text-[#B6ABA0] ml-2 font-mono-nums">
              Round {roundNumber}
              {settings.totalRounds > 0 ? `/${settings.totalRounds}` : ''}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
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
                const nextMuted = settings.soundEnabled;
                soundFX.setMuted(nextMuted);
                onUpdateSettings({
                  ...settings,
                  soundEnabled: !settings.soundEnabled,
                });
              }}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#B6ABA0] hover:text-[#F4EBDD] cursor-pointer"
              aria-label="Toggle sound"
            >
              {settings.soundEnabled ? (
                <Volume2 className="w-4 h-4 text-[#E26D27]" />
              ) : (
                <VolumeX className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 pt-6 sm:pt-10">
        {/* 1. PREPARING SCREEN */}
        {phase === 'PREPARING' && (
          <div className="max-w-lg mx-auto p-6 sm:p-8 rounded-3xl bg-[#141312] border border-[#2B2825] text-center">
            <p className="text-xs font-semibold text-[#E26D27]">
              {isTriviaMode
                ? 'Na Who Sabi? · Nigerian Trivia'
                : settings.gameMode === 'family_wahala'
                ? 'Family Wahala Edition'
                : 'Pass the Phone'}
            </p>
            <h1 className="mt-2 text-3xl font-semibold font-display text-[#F4EBDD]">
              Everybody don ready?
            </h1>
            <p className="mt-2 text-sm text-[#B6ABA0]">
              {players.length} players ·{' '}
              {isTriviaMode
                ? `${settings.triviaTimerSeconds || 20}s per question`
                : settings.roundTimerSeconds > 0
                ? `${settings.roundTimerSeconds / 60} Minute Round`
                : 'No Timer'}{' '}
              {!isTriviaMode &&
                `· ${getCategoryName(currentWord.category, settings.customCategories)}`}
            </p>
            <p className="mt-5 text-sm text-[#F4EBDD] bg-[#0A0A09] border border-[#2B2825] rounded-2xl p-4 leading-relaxed">
              {isTriviaMode
                ? 'Each player takes a turn answering a Nigerian trivia question before the clock runs out. Fast answers earn bonus points!'
                : 'Pass the phone around one by one. Hold your card to peek privately, then release before passing to the next person.'}
            </p>
            <button
              onClick={() =>
                setPhase(isTriviaMode ? 'TRIVIA_QUESTION' : 'CARD_DISTRIBUTION')
              }
              className="mt-6 w-full min-h-12 px-6 py-4 rounded-xl bg-[#E26D27] text-[#0A0A09] font-semibold text-base hover:bg-[#F07E38] transition-colors cursor-pointer"
            >
              {isTriviaMode ? 'Start Trivia Round' : 'Deal Cards'}
            </button>
          </div>
        )}

        {/* NA WHO SABI? TRIVIA QUESTION */}
        {isTriviaMode && phase === 'TRIVIA_QUESTION' && currentTriviaPlayer && (
          <div className="max-w-xl mx-auto">
            {!triviaTurnStarted ? (
              <div className="p-7 sm:p-9 rounded-3xl bg-[#141312] border border-[#E26D27] text-center">
                <p className="text-xs font-semibold text-[#E26D27]">
                  Na Who Sabi? · Player {triviaTurnIndex + 1} of {players.length}
                </p>
                <h2 className="mt-2 text-4xl font-semibold font-display text-[#F4EBDD]">
                  {currentTriviaPlayer.displayName}
                </h2>
                <p className="mt-2 text-sm text-[#B6ABA0]">
                  Hold your own phone. Tap below when you are ready for your {settings.triviaTimerSeconds || 20}s Nigerian trivia question.
                </p>
                <button
                  onClick={() => {
                    setTriviaTimeLeft(settings.triviaTimerSeconds || 20);
                    setTriviaTurnStarted(true);
                  }}
                  className="mt-6 w-full min-h-12 px-6 py-4 rounded-xl bg-[#E26D27] text-[#0A0A09] font-semibold text-base hover:bg-[#F07E38] cursor-pointer"
                >
                  Reveal My Question
                </button>
              </div>
            ) : (
              <div className="p-6 sm:p-8 rounded-3xl bg-[#141312] border border-[#2B2825] space-y-6">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold text-[#E26D27]">
                      {currentTriviaPlayer.displayName} · {triviaQuestion.category}
                    </p>
                    <p className="text-xs text-[#B6ABA0] mt-0.5">
                      Turn {triviaTurnIndex + 1} of {players.length}
                    </p>
                  </div>
                  <CountdownRing
                    remainingSeconds={triviaTimeLeft}
                    totalSeconds={settings.triviaTimerSeconds || 20}
                    compact
                  />
                </div>

                <h2 className="text-2xl sm:text-3xl font-semibold font-display text-[#F4EBDD] leading-snug">
                  {triviaQuestion.question}
                </h2>

                <div className="space-y-3">
                  {triviaQuestion.options.map((opt, idx) => (
                    <button
                      key={opt}
                      onClick={() => handleSelectTriviaOption(idx)}
                      className="w-full min-h-12 px-4 py-4 rounded-xl bg-[#0A0A09] border border-[#2B2825] hover:border-[#E26D27] hover:bg-[#1E1C1A] text-left font-semibold text-base text-[#F4EBDD] flex items-center gap-3 cursor-pointer transition-colors"
                    >
                      <span className="w-7 h-7 rounded-lg bg-[#141312] border border-[#2B2825] text-xs font-mono-nums font-semibold text-[#E26D27] flex items-center justify-center shrink-0">
                        {String.fromCharCode(65 + idx)}
                      </span>
                      <span>{opt}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* NA WHO SABI? TRIVIA REVEAL + "Pass am abeg. Next player" */}
        {isTriviaMode && phase === 'TRIVIA_REVEAL' && currentTriviaPlayer && (
          <div className="max-w-xl mx-auto space-y-4">
            <div
              className={`p-6 sm:p-8 rounded-3xl border text-center ${
                triviaSelectedOption === triviaQuestion.correctIndex
                  ? 'bg-[#F4EBDD] border-[#F4EBDD] text-[#0A0A09]'
                  : 'bg-[#141312] border-[#E26D27] text-[#F4EBDD]'
              }`}
            >
              <p
                className={`text-xs font-semibold ${
                  triviaSelectedOption === triviaQuestion.correctIndex
                    ? 'text-[#B84F14]'
                    : 'text-[#E26D27]'
                }`}
              >
                {triviaSelectedOption === -1
                  ? 'Time up'
                  : triviaSelectedOption === triviaQuestion.correctIndex
                  ? 'Correct. You too sabi'
                  : 'Omo, not quite'}
              </p>
              <h2 className="mt-2 text-2xl sm:text-3xl font-semibold font-display">
                Answer: {triviaQuestion.options[triviaQuestion.correctIndex]}
              </h2>
              <p
                className={`mt-2 text-sm ${
                  triviaSelectedOption === triviaQuestion.correctIndex
                    ? 'text-[#3F3A34]'
                    : 'text-[#B6ABA0]'
                }`}
              >
                {triviaQuestion.explanation}
              </p>
            </div>

            {triviaTurnIndex + 1 < players.length && (
              <div className="p-4 rounded-2xl bg-[#141312] border border-[#E26D27] text-center">
                <p className="text-lg font-semibold font-display text-[#E26D27]">
                  Pass am abeg. Next player
                </p>
                <p className="text-xs text-[#B6ABA0] mt-0.5">
                  Hand the phone to {players[triviaTurnIndex + 1].displayName}
                </p>
              </div>
            )}

            <button
              onClick={handleTriviaNextPlayer}
              className="w-full min-h-12 px-6 py-4 rounded-xl bg-[#E26D27] text-[#0A0A09] font-semibold text-base hover:bg-[#F07E38] cursor-pointer"
            >
              {triviaTurnIndex + 1 < players.length
                ? `Pass to ${players[triviaTurnIndex + 1].displayName}`
                : 'See Trivia Scoreboard'}
            </button>
          </div>
        )}

        {/* NA WHO SABI? TRIVIA RESULTS */}
        {isTriviaMode && phase === 'RESULTS' && (
          <div className="max-w-2xl mx-auto space-y-6">
            <div className="p-6 sm:p-8 rounded-2xl bg-[#F4EBDD] text-[#0A0A09]">
              <p className="text-xs font-semibold text-[#B84F14]">
                Na Who Sabi? · Round {roundNumber}
                {settings.totalRounds > 0 ? ` of ${settings.totalRounds}` : ''}
              </p>
              <h2 className="mt-2 text-3xl sm:text-4xl font-semibold font-display">
                {isSeriesComplete
                  ? `Trivia Champion: ${[...players].sort((a, b) => b.score - a.score)[0]?.displayName}!`
                  : 'Round complete: check who sabi pass'}
              </h2>
            </div>

            <div className="p-5 sm:p-6 rounded-2xl bg-[#141312] border border-[#2B2825]">
              <h3 className="text-lg font-semibold font-display mb-3 flex items-center gap-2">
                <Trophy className="w-4 h-4 text-[#E26D27]" />
                <span>Squad Trivia Scoreboard</span>
              </h3>
              <div className="space-y-2">
                {[...players]
                  .sort((a, b) => b.score - a.score)
                  .map((p, idx) => (
                    <div
                      key={p.id}
                      className="p-3 rounded-xl bg-[#0A0A09] border border-[#2B2825] flex items-center justify-between"
                    >
                      <div className="flex items-center gap-3">
                        <span className="w-5 text-xs font-mono-nums text-[#B6ABA0]">
                          #{idx + 1}
                        </span>
                        <span className="font-semibold text-sm text-[#F4EBDD]">
                          {p.displayName}
                        </span>
                      </div>
                      <div className="flex items-center gap-3">
                        {(triviaPointsThisRound[p.id] || 0) > 0 && (
                          <span className="text-xs font-mono-nums font-semibold text-[#F4EBDD]">
                            +{triviaPointsThisRound[p.id]}
                          </span>
                        )}
                        <span className="font-mono-nums font-semibold text-base text-[#E26D27]">
                          {p.score} pts
                        </span>
                      </div>
                    </div>
                  ))}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <button
                onClick={() =>
                  prepareNewRound(isSeriesComplete ? 1 : roundNumber + 1, usedWordIds)
                }
                className="flex-1 min-h-[52px] px-6 py-4 rounded-xl bg-[#E26D27] text-[#0A0A09] font-semibold text-base flex items-center justify-center gap-2 hover:bg-[#F07E38] cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>
                  {isSeriesComplete ? 'Start New Trivia Series' : 'Next Trivia Round'}
                </span>
              </button>
              <button
                onClick={onExitToSetup}
                className="min-h-[52px] px-6 py-4 rounded-xl bg-[#141312] border border-[#2B2825] text-[#F4EBDD] font-semibold text-base cursor-pointer"
              >
                Change Settings
              </button>
            </div>
          </div>
        )}

        {/* 2. PRIVATE CARD DISTRIBUTION (HOLD CARD TO REVEAL — PASS SHOWN ONLY AFTER PICKED) */}
        {phase === 'CARD_DISTRIBUTION' && !allCardsDistributed && currentDistPlayer && (
          <div className="max-w-md mx-auto">
            <p className="text-center text-xs font-mono-nums text-[#B6ABA0] mb-4">
              Card {distIndex + 1} of {players.length} · Pass the phone privately
            </p>

            <motion.div
              key={`card-${currentDistPlayer.id}`}
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.2 }}
              role="button"
              tabIndex={0}
              onPointerDown={startHoldingCard}
              onPointerUp={stopHoldingCard}
              onPointerLeave={stopHoldingCard}
              onPointerCancel={stopHoldingCard}
              onKeyDown={(e) => {
                if (e.key === ' ' || e.key === 'Enter') {
                  e.preventDefault();
                  startHoldingCard();
                }
              }}
              onKeyUp={(e) => {
                if (e.key === ' ' || e.key === 'Enter') {
                  stopHoldingCard();
                }
              }}
              onContextMenu={(e) => e.preventDefault()}
              className={`relative rounded-3xl border overflow-hidden select-none touch-none cursor-pointer transition-transform active:scale-[0.985] min-h-[410px] flex flex-col justify-between p-6 sm:p-8 text-center ${
                !isHoldingCard
                  ? hasPeekedCard
                    ? 'bg-[#141312] border-[#E26D27]'
                    : 'bg-[#141312] border-[#2B2825]'
                  : 'bg-[#F4EBDD] border-[#F4EBDD] text-[#0A0A09]'
              }`}
            >
              {!isHoldingCard ? (
                <div className="relative z-10 flex flex-col justify-between flex-1">
                  <div>
                    <p className="text-xs font-semibold text-[#E26D27]">
                      {hasPeekedCard ? <span className="inline-flex items-center gap-1"><Check className="w-4 h-4" aria-hidden="true" />Card picked</span> : 'Unopened card'}
                    </p>
                    <h2 className="mt-2 text-3xl sm:text-4xl font-semibold font-display text-[#F4EBDD] truncate">
                      {currentDistPlayer.displayName}
                    </h2>
                  </div>

                  <div className="my-auto py-8">
                    <div
                      className={`inline-block px-6 py-4 rounded-2xl border ${
                        hasPeekedCard
                          ? 'bg-[#0A0A09] border-[#E26D27]'
                          : 'bg-[#0A0A09] border-[#2B2825]'
                      }`}
                    >
                      <p className="text-base font-semibold font-display text-[#F4EBDD]">
                        {hasPeekedCard
                          ? 'Card Picked — Hold again to re-peek'
                          : 'Hold the card to reveal'}
                      </p>
                    </div>
                  </div>

                  <p className="text-xs font-medium text-[#B6ABA0]">
                    {hasPeekedCard
                      ? 'Pass am abeg. Next player'
                      : 'Make sure nobody else is looking'}
                  </p>
                </div>
              ) : (
                <div className="relative z-10 flex flex-col justify-between flex-1">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span>{currentDistPlayer.displayName}</span>
                    <Wordmark />
                  </div>

                  {currentSecret?.role === 'oniro' ? (
                    <div className="my-auto py-6">
                      <p className="text-xs font-semibold text-[#0A0A09]/70">
                        Your Role
                      </p>
                      <h2 className="mt-2 text-4xl font-semibold font-display text-[#0A0A09]">
                        Oniro
                      </h2>
                      <p className="mt-4 text-sm text-[#3F3A34]">
                        You no get the secret word. Blend in and bluff!
                      </p>
                      {currentSecret.hint ? (
                        <div className="mt-5 p-4 rounded-2xl bg-[#0A0A09] text-[#F4EBDD]">
                          <p className="text-xs text-[#B6ABA0]">Your Medium Hint</p>
                          <p className="mt-1 text-xl font-semibold font-display text-[#F4EBDD]">
                            {currentSecret.hint}
                          </p>
                        </div>
                      ) : (
                        <div className="mt-5 p-4 rounded-2xl bg-[#0A0A09] text-[#F4EBDD]">
                          <p className="text-sm font-medium text-[#B6ABA0]">
                            No hint this round — listen sharp and survive!
                          </p>
                        </div>
                      )}
                      {currentSecret.allies && currentSecret.allies.length > 0 && (
                        <p className="mt-4 text-xs font-semibold text-[#0A0A09]">
                          Fellow Oniro: {currentSecret.allies.join(', ')}
                        </p>
                      )}
                    </div>
                  ) : (
                    <div className="my-auto py-6">
                      <p className="text-xs font-semibold text-[#0A0A09]/70">
                        Your secret word
                      </p>
                      <h2 className="mt-2 text-4xl font-semibold font-display text-[#0A0A09] text-balance">
                        {currentSecret?.word}
                      </h2>
                      <p className="mt-4 text-sm text-[#3F3A34]">
                        Give clever clues without saying the word or making it too obvious for the Oniro.
                      </p>

                      {currentSecret?.specialRoleTitle && (
                        <div className="mt-5 p-4 rounded-2xl bg-[#0A0A09] text-[#F4EBDD]">
                          <p className="text-xs font-semibold text-[#E26D27]">
                            Special Role: {currentSecret.specialRoleTitle}
                          </p>
                          <p className="mt-1 text-xs text-[#B6ABA0]">
                            {currentSecret.specialRoleNote}
                          </p>
                        </div>
                      )}
                    </div>
                  )}

                  <p className="text-xs font-semibold opacity-75">
                    Release finger to hide card
                  </p>
                </div>
              )}
            </motion.div>

            {/* Show "Pass am abeg. Next player" ONLY AFTER Card Has Been Revealed / Picked */}
            {hasPeekedCard ? (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-4 space-y-3"
              >
                {distIndex + 1 < players.length && (
                  <p className="text-center text-sm font-semibold font-display text-[#E26D27]">
                    Pass am abeg. Next player
                  </p>
                )}
                <button
                  onClick={handleHideAndPass}
                  className="w-full min-h-12 px-6 py-4 rounded-xl bg-[#E26D27] text-[#0A0A09] font-semibold text-base flex items-center justify-center gap-2 hover:bg-[#F07E38] transition-colors cursor-pointer"
                >
                  <Check className="w-5 h-5" />
                  <span>
                    {distIndex + 1 < players.length
                      ? `Pass to ${players[distIndex + 1].displayName}`
                      : 'Lock Final Card'}
                  </span>
                </button>
              </motion.div>
            ) : (
              <p className="mt-4 text-center text-xs text-[#B6ABA0]">
                Hold the card above to view your word before passing
              </p>
            )}
          </div>
        )}

        {/* 2B. ALL CARDS DISTRIBUTED CONFIRMATION */}
        {phase === 'CARD_DISTRIBUTION' && allCardsDistributed && (
          <div className="max-w-lg mx-auto p-7 sm:p-9 rounded-3xl bg-[#F4EBDD] text-[#0A0A09] text-center">
            <h2 className="text-3xl font-semibold font-display">
              Everybody don collect their cards. Make the wahala begin!
            </h2>
            <p className="mt-3 text-sm text-[#3F3A34]">
              All {players.length} cards are picked and locked. Drop your clues freely around the circle!
            </p>
            <button
              onClick={handleStartRoundDiscussion}
              className="mt-7 w-full min-h-12 px-6 py-4 rounded-xl bg-[#E26D27] text-[#0A0A09] font-semibold text-base hover:bg-[#F07E38] transition-colors cursor-pointer"
            >
              START GAME
            </button>
          </div>
        )}

        {/* 3. OPEN DISCUSSION & CLUES (NO SPEAKING ORDER — JUST TIMER + END EARLY TO VOTE) */}
        {phase === 'DISCUSSION' && (
          <div className="max-w-2xl mx-auto space-y-5">
            <div className="p-6 sm:p-8 rounded-3xl bg-[#141312] border border-[#2B2825] flex flex-col sm:flex-row items-center justify-between gap-6">
              <div className="text-center sm:text-left">
                <p className="text-xs font-semibold text-[#E26D27]">
                  Round {roundNumber}
                  {extraRoundsUsed > 0 ? ` · Extra Round ${extraRoundsUsed}` : ''} ·{' '}
                  {getCategoryName(currentWord.category, settings.customCategories)}
                </p>
                <h2 className="mt-1.5 text-3xl sm:text-4xl font-semibold font-display text-[#F4EBDD]">
                  Drop Clues & Find the Liar
                </h2>
                <p className="mt-2 text-sm text-[#B6ABA0] max-w-md">
                  Talk freely, drop your clues, and read faces. Whenever the table is ready, jump straight into secret voting.
                </p>

                {settings.roundTimerSeconds > 0 && (
                  <div className="mt-5 flex justify-center sm:justify-start">
                    <button
                      onClick={() => setIsPaused((p) => !p)}
                      className="min-h-[42px] px-4 py-2 rounded-xl bg-[#0A0A09] border border-[#2B2825] text-sm font-semibold text-[#F4EBDD] flex items-center gap-2 hover:border-[#E26D27] cursor-pointer"
                    >
                      {isPaused ? (
                        <Play className="w-4 h-4 text-[#E26D27]" />
                      ) : (
                        <Pause className="w-4 h-4 text-[#E26D27]" />
                      )}
                      <span>{isPaused ? 'Resume Timer' : 'Pause Timer'}</span>
                    </button>
                  </div>
                )}
              </div>

              <CountdownRing
                remainingSeconds={remainingSeconds}
                totalSeconds={settings.roundTimerSeconds}
                isPaused={isPaused}
              />
            </div>

            {/* End Game Early to Voting CTA */}
            <div className="p-5 sm:p-6 rounded-2xl bg-[#141312] border border-[#E26D27] flex flex-col sm:flex-row items-center justify-between gap-4">
              <div>
                <p className="font-semibold font-display text-lg text-[#F4EBDD]">
                  Done giving clues?
                </p>
                <p className="text-xs sm:text-sm text-[#B6ABA0]">
                  End the round timer now and move straight to voting.
                </p>
              </div>
              <button
                onClick={() => enterVotingPhase(true)}
                className="w-full sm:w-auto min-h-[50px] px-6 py-3 rounded-xl bg-[#E26D27] text-[#0A0A09] font-semibold text-sm flex items-center justify-center gap-2 hover:bg-[#F07E38] cursor-pointer whitespace-nowrap"
              >
                <Flag className="w-4 h-4" />
                <span>End Game Early → Voting</span>
              </button>
            </div>
          </div>
        )}

        {/* 4. OUT-LOUD GROUP VOTING PHASE */}
        {phase === 'VOTING' && wrongAccusedPlayerIds.length === 0 && !missedTimedOut && (
          <div className="max-w-lg mx-auto space-y-5">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-[#E26D27]">
                  Vote Out Loud ·{' '}
                  {votePickLimit > 1
                    ? `Pick ${votePickLimit} Suspects`
                    : 'Pick 1 Suspect'}
                </p>
                <h2 className="text-2xl sm:text-3xl font-semibold font-display text-[#F4EBDD]">
                  Who Be The Oniro?
                </h2>
              </div>
              {settings.votingTimerSeconds > 0 && (
                <CountdownRing
                  remainingSeconds={voteRemainingSeconds}
                  totalSeconds={settings.votingTimerSeconds}
                  compact
                />
              )}
            </div>

            <div className="p-5 sm:p-6 rounded-3xl bg-[#141312] border border-[#2B2825] space-y-4">
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm text-[#B6ABA0]">
                  {votePickLimit > 1
                    ? 'Multiple Oniros dey this round. Argue out loud and pick 2 suspects below.'
                    : 'Argue and vote out loud. Settle on who the squad thinks is lying, then tap their name below.'}
                </p>
                {votePickLimit > 1 && (
                  <span className="shrink-0 text-xs font-mono-nums font-semibold px-3 py-1 rounded-lg bg-[#0A0A09] border border-[#E26D27] text-[#E26D27]">
                    {selectedSuspectIds.length}/{votePickLimit}
                  </span>
                )}
              </div>

              <div className="space-y-3">
                {players.map((candidate) => {
                  const isPicked = selectedSuspectIds.includes(candidate.id);
                  return (
                    <button
                      key={candidate.id}
                      type="button"
                      onClick={() => {
                        setSelectedSuspectIds((prev) => {
                          if (prev.includes(candidate.id)) {
                            return prev.filter((id) => id !== candidate.id);
                          }
                          if (votePickLimit === 1) {
                            return [candidate.id];
                          }
                          if (prev.length < votePickLimit) {
                            return [...prev, candidate.id];
                          }
                          return [...prev.slice(1), candidate.id];
                        });
                      }}
                      className={`w-full min-h-12 px-4 py-3 rounded-xl border flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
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
                        {isPicked ? <span className="inline-flex items-center gap-1"><Check className="w-4 h-4" aria-hidden="true" />Selected</span> : 'Pick'}
                      </span>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                disabled={selectedSuspectIds.length < votePickLimit}
                onClick={() => handleLockOutLoudAccusation(selectedSuspectIds)}
                className="w-full min-h-12 px-6 py-4 rounded-xl bg-[#F4EBDD] text-[#0A0A09] font-semibold text-base hover:bg-white disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                {selectedSuspectIds.length >= votePickLimit
                  ? `Confirm ${votePickLimit > 1 ? '2 Suspects' : 'Accusation'}: ${selectedSuspectPlayers
                      .map((p) => p.displayName)
                      .join(' & ')}`
                  : votePickLimit > 1
                  ? `Select ${votePickLimit - selectedSuspectIds.length} More Suspect${
                      votePickLimit - selectedSuspectIds.length > 1 ? 's' : ''
                    }`
                  : 'Select a Player Above'}
              </button>
            </div>
          </div>
        )}

        {/* 4B. WRONG PICK / MISSED ACCUSATION SCREEN */}
        {phase === 'VOTING' && (wrongAccusedPlayerIds.length > 0 || missedTimedOut) && (
          <motion.div
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            className="max-w-lg mx-auto p-6 sm:p-8 rounded-3xl bg-[#141312] border border-[#E26D27] text-center space-y-5"
          >
            <div>
              <p className="text-xs font-semibold text-[#E26D27]">
                {missedTimedOut ? 'Time up' : 'Wrong suspect'}
              </p>
              <h2 className="mt-2 text-3xl sm:text-4xl font-semibold font-display text-[#F4EBDD]">
                Una no get sharp eye, Oniro don go!
              </h2>
              <p className="mt-2 text-sm sm:text-base text-[#B6ABA0]">
                {missedTimedOut
                  ? 'The clock ran out before the squad locked in a suspect.'
                  : wrongAccusedPlayers.length > 1
                  ? `Neither ${wrongAccusedPlayers
                      .map((p) => p.displayName)
                      .join(' nor ')} is the Oniro`
                  : `${wrongAccusedPlayers[0]?.displayName} is innocent — not the Oniro`}
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-[#0A0A09] border border-[#2B2825] text-sm text-[#F4EBDD]">
              Do you want to play one more clue round to catch who the Oniro is, or give up and see who the Oniro was?
            </div>

            <div className="flex flex-col gap-3">
              <button
                type="button"
                onClick={handlePlayOneMoreRound}
                className="w-full min-h-12 px-6 py-4 rounded-xl bg-[#E26D27] text-[#0A0A09] font-semibold text-base hover:bg-[#F07E38] transition-colors cursor-pointer"
              >
                Play one more round to catch the Oniro
              </button>
              <button
                type="button"
                onClick={handleRevealOniroAfterMiss}
                className="w-full min-h-[52px] px-6 py-4 rounded-xl bg-[#0A0A09] border border-[#2B2825] text-[#F4EBDD] font-semibold text-base hover:border-[#F4EBDD] transition-colors cursor-pointer"
              >
                See Who The Oniro Is
              </button>
            </div>
          </motion.div>
        )}

        {/* 5. SUSPECT FINAL WORD GUESS (ROLE UNREVEALED WHILE TYPING) */}
        {phase === 'FINAL_GUESS' && caughtPlayer && (
          <div className="max-w-lg mx-auto p-6 sm:p-8 rounded-3xl bg-[#141312] border border-[#E26D27] text-center space-y-4">
            <div className="flex justify-center">
              <CountdownRing
                remainingSeconds={finalGuessRemaining}
                totalSeconds={settings.finalGuessSeconds || 45}
                compact
              />
            </div>
            <p className="text-xs font-semibold text-[#E26D27]">
              Suspect Voted Out
            </p>
            <h2 className="text-3xl font-semibold font-display text-[#F4EBDD]">
              {caughtPlayer.displayName} — Final Guess
            </h2>
            <p className="text-sm text-[#B6ABA0]">
              Pass the phone to <strong className="text-[#F4EBDD]">{caughtPlayer.displayName}</strong>. Type the secret word below before the clock runs out.
            </p>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                haptics.voteLock();
                completeRound(caughtPlayerId, caughtPlayerIds, votes, finalGuessInput.trim());
              }}
              className="mt-4 space-y-3"
            >
              <input
                type="text"
                autoFocus
                value={finalGuessInput}
                onChange={(e) => setFinalGuessInput(e.target.value)}
                placeholder="Type the secret word..."
                className="w-full px-4 py-4 rounded-xl bg-[#0A0A09] border border-[#E26D27] text-base text-[#F4EBDD] placeholder:text-[#787166] focus:outline-none"
              />
              <button
                type="submit"
                className="w-full min-h-[52px] px-6 py-4 rounded-xl bg-[#E26D27] text-[#0A0A09] font-semibold text-base hover:bg-[#F07E38] transition-colors cursor-pointer"
              >
                Submit Word Guess
              </button>
            </form>
          </div>
        )}

        {/* 6. RESULTS SCREEN */}
        {!isTriviaMode && phase === 'RESULTS' && roundResult && (
          <RoundResultsView
            result={roundResult}
            players={players}
            totalRounds={settings.totalRounds}
            canControl
            onPlayAgain={() =>
              prepareNewRound(
                isSeriesComplete ? 1 : roundNumber + 1,
                usedWordIds
              )
            }
            onBackToSetup={onExitToSetup}
          />
        )}
      </main>
    </div>
  );
};
