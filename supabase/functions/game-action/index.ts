import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { DEFAULT_WORD_BANK } from '../_shared/wordBank.ts';
import { TRIVIA_BANK } from '../_shared/triviaBank.ts';
import {
  assignRoundCards,
  computeVoteTallies,
  evaluateRoundResult,
  getVotePickLimit,
  pickTriviaQuestion,
  pickWordForRound,
} from '../_shared/gameEngine.ts';
import type {
  GamePhase,
  GameSettings,
  Player,
  PlayerCardSecret,
  RoundResult,
  SeriesVoteSnapshot,
  SpecialRoleId,
  TriviaQuestion,
  WordEntry,
} from '../_shared/types.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

interface PublicRoomState {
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
  caughtPlayerIds: string[];
  phaseEndsAt: number | null;
  pausedRemainingMs: number | null;
  endedEarlyToVote: boolean;
  lastResult: RoundResult | null;
  activeTrivia: {
    id: string;
    question: string;
    options: string[];
    category: string;
    correctIndex: number | null;
    explanation: string | null;
    answeredPlayerIds: string[];
  } | null;
  voiceParticipants: Array<{ playerId: string; muted: boolean; listenOnly?: boolean }>;
  cardPeekedPlayerIds?: string[];
  kickedPlayerIds?: string[];
}

interface RoomSecretState {
  playerTokens: Record<string, string>;
  usedWordIds: string[];
  usedTriviaIds: string[];
  currentWord: WordEntry | null;
  oniroIds: string[];
  oddWordIds: string[];
  specialRolesMap: Record<string, SpecialRoleId>;
  votes: Record<string, string[]>;
  revoteCandidates: string[] | null;
  lockedCaughtIds: string[];
  caughtPlayerId: string | null;
  caughtPlayerIds: string[];
  currentTrivia: TriviaQuestion | null;
  triviaAnswers: Record<string, { optionIndex: number; answeredAt: number }>;
  triviaStartedAt: number | null;
  voteHistory: SeriesVoteSnapshot[];
}

function jsonResponse(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function extractErrorMessage(err: unknown, fallback = 'Server error'): string {
  if (err instanceof Error && err.message) return err.message;
  if (err && typeof err === 'object' && 'message' in err) {
    const msg = String((err as { message?: unknown }).message || '').trim();
    const code = 'code' in err ? String((err as { code?: unknown }).code || '').trim() : '';
    if (msg) return code ? `${msg} (${code})` : msg;
  }
  return fallback;
}

function randomHex(bytesLen: number): string {
  const bytes = new Uint8Array(bytesLen);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function generateCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(5);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => chars[b % chars.length]).join('');
}

function defaultSettings(overrides?: Partial<GameSettings>): GameSettings {
  return {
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
    soundEnabled: true,
    totalRounds: 3,
    votingRule: 'plurality',
    anonymousVoting: false,
    finalGuessEnabled: true,
    finalGuessSeconds: 45,
    enableSpecialRoles: false,
    triviaTimerSeconds: 20,
    customCategories: [],
    customWords: [],
    ...overrides,
  };
}

function pickRandomSubset(ids: string[], count: number): string[] {
  const copy = [...ids];
  const picked: string[] = [];
  while (picked.length < count && copy.length > 0) {
    const idx = Math.floor(Math.random() * copy.length);
    picked.push(copy.splice(idx, 1)[0]);
  }
  return picked;
}

function buildActiveTrivia(
  secretState: RoomSecretState,
  phase: GamePhase
): PublicRoomState['activeTrivia'] {
  if (
    !secretState.currentTrivia ||
    (phase !== 'TRIVIA_QUESTION' && phase !== 'TRIVIA_REVEAL')
  ) {
    return null;
  }
  return {
    id: secretState.currentTrivia.id,
    question: secretState.currentTrivia.question,
    options: secretState.currentTrivia.options,
    category: secretState.currentTrivia.category,
    correctIndex:
      phase === 'TRIVIA_REVEAL' ? secretState.currentTrivia.correctIndex : null,
    explanation:
      phase === 'TRIVIA_REVEAL' ? secretState.currentTrivia.explanation : null,
    answeredPlayerIds: Object.keys(secretState.triviaAnswers || {}),
  };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, serviceKey);

    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const action = String(body.action || body.type || '');

    async function insertSystemMessage(roomCode: string, text: string) {
      await supabase.from('room_messages').insert({
        id: `sys-${Date.now()}-${randomHex(3)}`,
        room_code: roomCode,
        sender_id: 'system',
        sender_name: 'ONIRO',
        text,
        is_system: true,
        created_at: Date.now(),
      });
    }

    async function loadWordBank(): Promise<WordEntry[]> {
      const { data } = await supabase.from('words').select('*');
      if (!data || data.length === 0) {
        return DEFAULT_WORD_BANK;
      }
      const dbWords: WordEntry[] = data.map((row) => ({
        id: String(row.id),
        word: String(row.word),
        category: String(row.category),
        hint: String(row.hint),
        relatedWord: String(row.related_word || row.word),
        alternativeSpellings: Array.isArray(row.alternative_spellings)
          ? row.alternative_spellings
          : [],
        isActive: Boolean(row.is_active),
      }));
      const byId = new Map<string, WordEntry>();
      for (const w of DEFAULT_WORD_BANK) byId.set(w.id, w);
      for (const dw of dbWords) byId.set(dw.id, dw);
      return Array.from(byId.values());
    }

    async function syncLeaderboardForRound(
      players: Player[],
      pointsDelta: Record<string, number>,
      wonMap: Record<string, boolean>
    ) {
      for (const p of players) {
        if (p.isSpectator) continue;
        const playerKey = p.displayName.toLowerCase().trim();
        if (!playerKey) continue;
        const pts = pointsDelta[p.id] || 0;
        const won = Boolean(wonMap[p.id]);
        const { data: existing } = await supabase
          .from('leaderboard_entries')
          .select('*')
          .eq('player_key', playerKey)
          .maybeSingle();

        await supabase.from('leaderboard_entries').upsert({
          player_key: playerKey,
          display_name: p.displayName,
          avatar_id: p.avatarId || 'default',
          points: (existing?.points || 0) + pts,
          wins: (existing?.wins || 0) + (won ? 1 : 0),
          games_played: (existing?.games_played || 0) + 1,
          updated_at: new Date().toISOString(),
        });
      }
    }

    async function persistRoom(
      roomCode: string,
      publicState: PublicRoomState,
      secretState: RoomSecretState
    ) {
      const [roomRes, secretRes] = await Promise.all([
        supabase
          .from('rooms')
          .update({
            room_name: publicState.roomName,
            visibility: publicState.visibility,
            host_id: publicState.hostId,
            phase: publicState.phase,
            round_number: publicState.roundNumber,
            public_state: publicState,
            updated_at: new Date().toISOString(),
          })
          .eq('room_code', roomCode),
        supabase
          .from('room_secrets')
          .update({
            secret_state: secretState,
            updated_at: new Date().toISOString(),
          })
          .eq('room_code', roomCode),
      ]);
      if (roomRes.error) throw roomRes.error;
      if (secretRes.error) throw secretRes.error;
    }

    async function fetchMyCard(
      roomCode: string,
      playerId: string,
      roundNumber: number
    ): Promise<PlayerCardSecret | null> {
      if (roundNumber <= 0) return null;
      const { data } = await supabase
        .from('player_cards')
        .select('card')
        .eq('room_code', roomCode)
        .eq('player_id', playerId)
        .eq('round_number', roundNumber)
        .maybeSingle();
      return (data?.card as PlayerCardSecret | null) ?? null;
    }

    async function createNewRoomRecord(params: {
      displayName: string;
      avatarId: string;
      visibility: 'private' | 'public';
      roomName?: string;
      settings?: Partial<GameSettings>;
    }) {
      let roomCode = generateCode();
      for (let i = 0; i < 6; i++) {
        const { data: exists } = await supabase
          .from('rooms')
          .select('room_code')
          .eq('room_code', roomCode)
          .maybeSingle();
        if (!exists) break;
        roomCode = generateCode();
      }

      const playerId = crypto.randomUUID();
      const playerToken = randomHex(20);
      const cleanName = params.displayName.trim().slice(0, 24) || 'Host';
      const roomName =
        (params.roomName || `${cleanName}'s Room`).trim().slice(0, 36) ||
        `${cleanName}'s Room`;

      const hostPlayer: Player = {
        id: playerId,
        displayName: cleanName,
        avatarId: params.avatarId || 'default',
        isHost: true,
        isConnected: true,
        isSpectator: false,
        score: 0,
        gamesPlayed: 0,
        wins: 0,
      };

      const publicState: PublicRoomState = {
        roomCode,
        roomName,
        visibility: params.visibility,
        hostId: playerId,
        phase: 'LOBBY',
        settings: defaultSettings(params.settings),
        players: [hostPlayer],
        roundNumber: 0,
        clueOrder: [],
        currentTurnIndex: 0,
        votedPlayerIds: [],
        revoteCandidates: null,
        caughtPlayerId: null,
        caughtPlayerIds: [],
        phaseEndsAt: null,
        pausedRemainingMs: null,
        endedEarlyToVote: false,
        lastResult: null,
        activeTrivia: null,
        voiceParticipants: [],
        cardPeekedPlayerIds: [],
        kickedPlayerIds: [],
      };

      const secretState: RoomSecretState = {
        playerTokens: { [playerId]: playerToken },
        usedWordIds: [],
        usedTriviaIds: [],
        currentWord: null,
        oniroIds: [],
        oddWordIds: [],
        specialRolesMap: {},
        votes: {},
        revoteCandidates: null,
        lockedCaughtIds: [],
        caughtPlayerId: null,
        caughtPlayerIds: [],
        currentTrivia: null,
        triviaAnswers: {},
        triviaStartedAt: null,
        voteHistory: [],
      };

      const { error: roomErr } = await supabase.from('rooms').insert({
        room_code: roomCode,
        room_name: roomName,
        visibility: params.visibility,
        host_id: playerId,
        phase: 'LOBBY',
        round_number: 0,
        public_state: publicState,
      });
      if (roomErr) throw roomErr;

      const { error: secretErr } = await supabase.from('room_secrets').insert({
        room_code: roomCode,
        secret_state: secretState,
      });
      if (secretErr) throw secretErr;

      await insertSystemMessage(
        roomCode,
        `${cleanName} opened the room. Share the code or invite link!`
      );

      return { roomCode, playerId, playerToken, room: publicState };
    }

    if (action === 'room:create') {
      const created = await createNewRoomRecord({
        displayName: String(body.displayName || 'Host'),
        avatarId: String(body.avatarId || 'default'),
        visibility: body.visibility === 'public' ? 'public' : 'private',
        roomName: typeof body.roomName === 'string' ? body.roomName : undefined,
        settings:
          body.settings && typeof body.settings === 'object'
            ? (body.settings as Partial<GameSettings>)
            : undefined,
      });
      return jsonResponse({
        ok: true,
        ...created,
        myCard: null,
        serverNow: Date.now(),
      });
    }

    if (action === 'room:quick_match') {
      const displayName = String(body.displayName || 'Naija Player').trim().slice(0, 24);
      const avatarId = String(body.avatarId || 'default');
      const cutoff = new Date(Date.now() - 30 * 60 * 1000).toISOString();
      const { data: candidates } = await supabase
        .from('rooms')
        .select('room_code, public_state')
        .eq('visibility', 'public')
        .eq('phase', 'LOBBY')
        .gte('updated_at', cutoff)
        .order('updated_at', { ascending: false })
        .limit(10);

      const waiting = (candidates || []).find((r) => {
        const st = r.public_state as PublicRoomState;
        const active = (st.players || []).filter((p) => !p.isSpectator);
        return active.length < 25 && (st.players || []).some((p) => p.isConnected !== false);
      });

      if (!waiting) {
        const created = await createNewRoomRecord({
          displayName,
          avatarId,
          visibility: 'public',
          roomName: `${displayName || 'Public'}'s Open Table`,
          settings:
            body.settings && typeof body.settings === 'object'
              ? (body.settings as Partial<GameSettings>)
              : undefined,
        });
        return jsonResponse({
          ok: true,
          ...created,
          myCard: null,
          serverNow: Date.now(),
        });
      }

      body.roomCode = waiting.room_code;
      // Fall through to room:join
    }

    if (action === 'room:join' || action === 'room:quick_match') {
      const roomCode = String(body.roomCode || '').toUpperCase().trim();
      if (!roomCode) {
        return jsonResponse({ error: 'Please enter a room code.' }, 400);
      }

      const [{ data: roomRow }, { data: secretRow }] = await Promise.all([
        supabase.from('rooms').select('*').eq('room_code', roomCode).maybeSingle(),
        supabase.from('room_secrets').select('*').eq('room_code', roomCode).maybeSingle(),
      ]);

      if (!roomRow || !secretRow) {
        return jsonResponse(
          { error: `Room "${roomCode}" no dey exist. Check the code abeg.` },
          404
        );
      }

      const publicState = roomRow.public_state as PublicRoomState;
      const secretState = secretRow.secret_state as RoomSecretState;

      const existingId = typeof body.playerId === 'string' ? body.playerId : '';
      const existingToken = typeof body.playerToken === 'string' ? body.playerToken : '';
      if (
        existingId &&
        existingToken &&
        secretState.playerTokens[existingId] === existingToken
      ) {
        const existingPlayer = publicState.players.find((p) => p.id === existingId);
        if (existingPlayer) {
          existingPlayer.isConnected = true;
          await persistRoom(roomCode, publicState, secretState);
          const myCard = await fetchMyCard(roomCode, existingId, publicState.roundNumber);
          return jsonResponse({
            ok: true,
            roomCode,
            playerId: existingId,
            playerToken: existingToken,
            room: publicState,
            myCard,
            serverNow: Date.now(),
          });
        }
      }

      if (publicState.players.length >= 35) {
        return jsonResponse({ error: 'Room don full.' }, 400);
      }

      let displayName = String(body.displayName || 'Player').trim().slice(0, 24);
      if (!displayName) displayName = `Player ${publicState.players.length + 1}`;
      const baseName = displayName;
      let suffix = 2;
      while (
        publicState.players.some(
          (p) => p.displayName.toLowerCase() === displayName.toLowerCase()
        )
      ) {
        displayName = `${baseName} ${suffix++}`;
      }

      const rawSupportingId =
        typeof body.supportingPlayerId === 'string' ? body.supportingPlayerId.trim() : '';
      const supportedPlayer = rawSupportingId
        ? publicState.players.find((p) => p.id === rawSupportingId && !p.isSpectator) ||
          publicState.players.find((p) => p.id === rawSupportingId)
        : undefined;

      const playerId = crypto.randomUUID();
      const playerToken = randomHex(20);
      const newPlayer: Player = {
        id: playerId,
        displayName,
        avatarId: String(body.avatarId || 'default'),
        isHost: false,
        isConnected: true,
        isSpectator: true,
        seatRequested: false,
        queuedAsPlayer: false,
        ...(supportedPlayer
          ? {
              supportingPlayerId: supportedPlayer.id,
              supportingPlayerName: supportedPlayer.displayName,
            }
          : {}),
        score: 0,
        gamesPlayed: 0,
        wins: 0,
      };

      publicState.players.push(newPlayer);
      secretState.playerTokens[playerId] = playerToken;
      await persistRoom(roomCode, publicState, secretState);
      await insertSystemMessage(
        roomCode,
        supportedPlayer
          ? `${displayName} joined as a spectator cheering for ${supportedPlayer.displayName}.`
          : `${displayName} joined as a spectator.`
      );

      return jsonResponse({
        ok: true,
        roomCode,
        playerId,
        playerToken,
        room: publicState,
        myCard: null,
        serverNow: Date.now(),
      });
    }

    // All remaining actions require valid roomCode + playerId + playerToken
    const roomCode = String(body.roomCode || '').toUpperCase().trim();
    const playerId = String(body.playerId || '');
    const playerToken = String(body.playerToken || '');
    if (!roomCode || !playerId || !playerToken) {
      return jsonResponse({ error: 'Missing room authentication.' }, 401);
    }

    const [{ data: roomRow }, { data: secretRow }] = await Promise.all([
      supabase.from('rooms').select('*').eq('room_code', roomCode).maybeSingle(),
      supabase.from('room_secrets').select('*').eq('room_code', roomCode).maybeSingle(),
    ]);

    if (!roomRow || !secretRow) {
      return jsonResponse({ error: 'Room not found.' }, 404);
    }

    const publicState = roomRow.public_state as PublicRoomState;
    const secretState = secretRow.secret_state as RoomSecretState;

    if (secretState.playerTokens[playerId] !== playerToken) {
      return jsonResponse({ error: 'Invalid player session token.' }, 403);
    }

    const senderPlayer = publicState.players.find((p) => p.id === playerId);
    const isHost = publicState.hostId === playerId;
    const activePlayers = publicState.players.filter((p) => !p.isSpectator);

    if (action === 'room:get_my_card') {
      const card =
        senderPlayer && !senderPlayer.isSpectator
          ? await fetchMyCard(roomCode, playerId, publicState.roundNumber)
          : null;
      return jsonResponse({
        ok: true,
        myCard: card,
        serverNow: Date.now(),
      });
    }

    async function finalizeRound(finalGuess: string | null) {
      if (!secretState.currentWord) return;
      const normalizedVotes: Record<string, string[]> = {};
      for (const [vid, targets] of Object.entries(secretState.votes || {})) {
        normalizedVotes[vid] = Array.isArray(targets) ? targets : [targets];
      }
      secretState.voteHistory = [
        ...(secretState.voteHistory || []),
        { roundNumber: publicState.roundNumber, votes: normalizedVotes },
      ];

      const result = evaluateRoundResult({
        roundNumber: publicState.roundNumber,
        gameMode: publicState.settings.gameMode,
        players: publicState.players,
        wordEntry: secretState.currentWord,
        oniroIds: secretState.oniroIds,
        oddWordIds: secretState.oddWordIds,
        votes: secretState.votes,
        caughtPlayerId: secretState.caughtPlayerId,
        caughtPlayerIds: secretState.caughtPlayerIds,
        finalGuessSubmitted: finalGuess,
        endedEarlyToVote: publicState.endedEarlyToVote,
        settings: publicState.settings,
        specialRolesMap: secretState.specialRolesMap,
        voteHistory: secretState.voteHistory,
      });

      const wonMap: Record<string, boolean> = {};
      for (const p of publicState.players) {
        if (p.isSpectator) continue;
        const pts = result.pointsAwarded[p.id] || 0;
        p.score += pts;
        p.gamesPlayed += 1;
        const isOniro = secretState.oniroIds.includes(p.id);
        const isOdd = secretState.oddWordIds.includes(p.id);
        const won = result.isAllOniroTwist
          ? result.finalGuessCorrect
            ? result.caughtPlayerId === p.id
            : result.caughtPlayerId !== p.id
          : (result.winningSide === 'players' && !isOniro && !isOdd) ||
            (result.winningSide === 'oniro' && isOniro) ||
            (result.winningSide === 'odd_one' && isOdd);
        if (won) p.wins += 1;
        wonMap[p.id] = won;
      }

      publicState.lastResult = result;
      publicState.phase = 'RESULTS';
      publicState.phaseEndsAt = null;
      publicState.pausedRemainingMs = null;
      publicState.caughtPlayerId = secretState.caughtPlayerId;
      publicState.caughtPlayerIds = secretState.caughtPlayerIds;

      await persistRoom(roomCode, publicState, secretState);
      await syncLeaderboardForRound(publicState.players, result.pointsAwarded, wonMap);
    }

    async function resolveVotingOutcome() {
      const basePickLimit = getVotePickLimit(activePlayers.length, publicState.settings);
      const outcome = computeVoteTallies(
        activePlayers,
        secretState.votes,
        secretState.revoteCandidates || undefined,
        secretState.specialRolesMap
      );

      if (
        basePickLimit === 1 &&
        publicState.settings.votingRule === 'majority' &&
        !outcome.majorityReached
      ) {
        if (
          publicState.settings.tieBreakRule === 'revote' &&
          !secretState.revoteCandidates &&
          outcome.topPlayerIds.length > 0
        ) {
          secretState.revoteCandidates = outcome.topPlayerIds;
          secretState.lockedCaughtIds = [];
          secretState.votes = {};
          publicState.revoteCandidates = outcome.topPlayerIds;
          publicState.votedPlayerIds = [];
          publicState.phaseEndsAt =
            publicState.settings.votingTimerSeconds > 0
              ? Date.now() + publicState.settings.votingTimerSeconds * 1000
              : null;
          await persistRoom(roomCode, publicState, secretState);
          return;
        }
        secretState.caughtPlayerId = null;
        secretState.caughtPlayerIds = [];
        await finalizeRound(null);
        return;
      }

      let caughtIds: string[] = [];

      if (basePickLimit === 1 || secretState.revoteCandidates) {
        const slotsLeft = Math.max(
          1,
          basePickLimit - (secretState.lockedCaughtIds?.length || 0)
        );
        if (slotsLeft === 1) {
          if (
            outcome.isTie &&
            publicState.settings.tieBreakRule === 'revote' &&
            !secretState.revoteCandidates
          ) {
            secretState.revoteCandidates = outcome.topPlayerIds;
            secretState.votes = {};
            publicState.revoteCandidates = outcome.topPlayerIds;
            publicState.votedPlayerIds = [];
            publicState.phaseEndsAt =
              publicState.settings.votingTimerSeconds > 0
                ? Date.now() + publicState.settings.votingTimerSeconds * 1000
                : null;
            await persistRoom(roomCode, publicState, secretState);
            return;
          }

          let resolvedOne: string | null = null;
          if (outcome.topPlayerIds.length === 1) {
            resolvedOne = outcome.topPlayerIds[0];
          } else if (outcome.topPlayerIds.length > 1) {
            resolvedOne =
              outcome.topPlayerIds[
                Math.floor(Math.random() * outcome.topPlayerIds.length)
              ];
          }
          caughtIds = resolvedOne
            ? Array.from(new Set([...(secretState.lockedCaughtIds || []), resolvedOne]))
            : [...(secretState.lockedCaughtIds || [])];
        } else {
          const nonZero = outcome.tallies.filter((t) => t.votesReceived > 0);
          caughtIds = Array.from(
            new Set([
              ...(secretState.lockedCaughtIds || []),
              ...nonZero.slice(0, slotsLeft).map((t) => t.playerId),
            ])
          );
        }
      } else {
        const nonZero = outcome.tallies.filter((t) => t.votesReceived > 0);
        if (nonZero.length <= 2) {
          caughtIds = nonZero.map((t) => t.playerId);
        } else {
          const cutoffVotes = nonZero[1].votesReceived;
          const strictlyAbove = nonZero
            .filter((t) => t.votesReceived > cutoffVotes)
            .map((t) => t.playerId);
          const atCutoff = nonZero
            .filter((t) => t.votesReceived === cutoffVotes)
            .map((t) => t.playerId);

          if (strictlyAbove.length + atCutoff.length <= 2) {
            caughtIds = [...strictlyAbove, ...atCutoff];
          } else if (
            publicState.settings.tieBreakRule === 'revote' &&
            !secretState.revoteCandidates
          ) {
            secretState.lockedCaughtIds = strictlyAbove;
            secretState.revoteCandidates = atCutoff;
            secretState.votes = {};
            publicState.revoteCandidates = atCutoff;
            publicState.votedPlayerIds = [];
            publicState.phaseEndsAt =
              publicState.settings.votingTimerSeconds > 0
                ? Date.now() + publicState.settings.votingTimerSeconds * 1000
                : null;
            await persistRoom(roomCode, publicState, secretState);
            return;
          } else {
            const needed = Math.max(0, 2 - strictlyAbove.length);
            caughtIds = [...strictlyAbove, ...pickRandomSubset(atCutoff, needed)];
          }
        }
      }

      secretState.caughtPlayerIds = caughtIds;
      const hitOniroIds = caughtIds.filter((id) => secretState.oniroIds.includes(id));
      const caughtId = hitOniroIds[0] ?? caughtIds[0] ?? null;
      secretState.caughtPlayerId = caughtId;

      const isOniroCaught =
        hitOniroIds.length > 0 &&
        publicState.settings.finalGuessEnabled !== false &&
        (publicState.settings.gameMode === 'classic' ||
          publicState.settings.gameMode === 'double_wahala' ||
          publicState.settings.gameMode === 'family_wahala');

      if (isOniroCaught) {
        publicState.phase = 'FINAL_GUESS';
        publicState.caughtPlayerId = caughtId;
        publicState.caughtPlayerIds = caughtIds;
        publicState.phaseEndsAt =
          Date.now() + (publicState.settings.finalGuessSeconds || 45) * 1000;
        publicState.pausedRemainingMs = null;
        await persistRoom(roomCode, publicState, secretState);
      } else {
        await finalizeRound(null);
      }
    }

    async function resolveTriviaRound() {
      if (!secretState.currentTrivia) return;
      const durationMs = (publicState.settings.triviaTimerSeconds || 20) * 1000;
      const start = secretState.triviaStartedAt || Date.now();
      const pointsDelta: Record<string, number> = {};
      const wonMap: Record<string, boolean> = {};

      for (const p of publicState.players) {
        if (p.isSpectator) continue;
        p.gamesPlayed += 1;
        const ans = secretState.triviaAnswers[p.id];
        if (ans && ans.optionIndex === secretState.currentTrivia.correctIndex) {
          const elapsed = ans.answeredAt - start;
          const speedBonus = elapsed <= durationMs / 2 ? 1 : 0;
          const pts = 3 + speedBonus;
          p.score += pts;
          p.wins += 1;
          pointsDelta[p.id] = pts;
          wonMap[p.id] = true;
        } else {
          pointsDelta[p.id] = 0;
          wonMap[p.id] = false;
        }
      }

      publicState.phase = 'TRIVIA_REVEAL';
      publicState.phaseEndsAt = null;
      publicState.pausedRemainingMs = null;
      publicState.activeTrivia = buildActiveTrivia(secretState, 'TRIVIA_REVEAL');
      await persistRoom(roomCode, publicState, secretState);
      await syncLeaderboardForRound(publicState.players, pointsDelta, wonMap);
    }

    async function startNewRound(): Promise<PlayerCardSecret | null> {
      for (const p of publicState.players) {
        if (p.queuedAsPlayer) {
          p.isSpectator = false;
          p.queuedAsPlayer = false;
          p.seatRequested = false;
        }
      }

      const isNewSeries =
        publicState.settings.totalRounds > 0 &&
        publicState.roundNumber >= publicState.settings.totalRounds;
      if (isNewSeries) {
        publicState.roundNumber = 0;
        secretState.voteHistory = [];
        for (const p of publicState.players) p.score = 0;
      }

      if (publicState.settings.gameMode === 'na_who_sabi') {
        publicState.roundNumber += 1;
        const { question, nextUsedIds } = pickTriviaQuestion(
          TRIVIA_BANK,
          secretState.usedTriviaIds
        );
        secretState.usedTriviaIds = nextUsedIds;
        secretState.currentTrivia = question;
        secretState.triviaAnswers = {};
        secretState.triviaStartedAt = Date.now();
        publicState.phase = 'TRIVIA_QUESTION';
        publicState.cardPeekedPlayerIds = [];
        publicState.pausedRemainingMs = null;
        publicState.phaseEndsAt =
          Date.now() + (publicState.settings.triviaTimerSeconds || 20) * 1000;
        publicState.activeTrivia = buildActiveTrivia(secretState, 'TRIVIA_QUESTION');
        await persistRoom(roomCode, publicState, secretState);
        return null;
      }

      const wordBank = await loadWordBank();
      publicState.roundNumber += 1;
      const { word: wordEntry, nextUsedWordIds } = pickWordForRound(
        wordBank,
        publicState.settings,
        secretState.usedWordIds
      );
      secretState.currentWord = wordEntry;
      secretState.usedWordIds = nextUsedWordIds;

      const { assignments, oniroIds, oddWordIds, specialRolesMap } = assignRoundCards(
        publicState.players,
        publicState.settings,
        wordEntry
      );

      secretState.oniroIds = oniroIds;
      secretState.oddWordIds = oddWordIds;
      secretState.specialRolesMap = specialRolesMap;
      secretState.votes = {};
      secretState.revoteCandidates = null;
      secretState.lockedCaughtIds = [];
      secretState.caughtPlayerId = null;
      secretState.caughtPlayerIds = [];

      publicState.clueOrder = [];
      publicState.currentTurnIndex = 0;
      publicState.votedPlayerIds = [];
      publicState.revoteCandidates = null;
      publicState.caughtPlayerId = null;
      publicState.caughtPlayerIds = [];
      publicState.endedEarlyToVote = false;
      publicState.lastResult = null;
      publicState.activeTrivia = null;
      publicState.cardPeekedPlayerIds = [];
      publicState.phase = 'CARD_DISTRIBUTION';
      publicState.pausedRemainingMs = null;
      publicState.phaseEndsAt = null;

      // Write private per-player cards into protected player_cards table (strictly null for spectators)
      const cardRows = publicState.players.map((p) => ({
        room_code: roomCode,
        player_id: p.id,
        round_number: publicState.roundNumber,
        card: p.isSpectator ? null : assignments[p.id] || null,
      }));
      await supabase.from('player_cards').upsert(cardRows);
      await persistRoom(roomCode, publicState, secretState);

      return senderPlayer && !senderPlayer.isSpectator
        ? assignments[playerId] || null
        : null;
    }

    let returnedCard: PlayerCardSecret | null = null;

    if (action === 'room:update_settings' && isHost && publicState.phase === 'LOBBY') {
      const nextSettings = body.settings as Partial<GameSettings>;
      publicState.settings = { ...publicState.settings, ...nextSettings };
      await persistRoom(roomCode, publicState, secretState);
    } else if (action === 'room:update_visibility' && isHost) {
      publicState.visibility = body.visibility === 'public' ? 'public' : 'private';
      if (typeof body.roomName === 'string' && body.roomName.trim()) {
        publicState.roomName = body.roomName.trim().slice(0, 36);
      }
      await persistRoom(roomCode, publicState, secretState);
    } else if (action === 'room:toggle_spectator' && publicState.phase === 'LOBBY') {
      if (senderPlayer) {
        if (!senderPlayer.isSpectator) {
          senderPlayer.isSpectator = true;
          senderPlayer.seatRequested = false;
          senderPlayer.queuedAsPlayer = false;
          await persistRoom(roomCode, publicState, secretState);
        } else if (isHost) {
          senderPlayer.isSpectator = false;
          senderPlayer.seatRequested = false;
          senderPlayer.queuedAsPlayer = false;
          await persistRoom(roomCode, publicState, secretState);
        } else {
          return jsonResponse(
            { error: 'Send a player seat request to the Host to join the table.' },
            403
          );
        }
      }
    } else if (action === 'room:request_seat') {
      if (senderPlayer && senderPlayer.isSpectator && !senderPlayer.queuedAsPlayer) {
        if (!senderPlayer.seatRequested) {
          senderPlayer.seatRequested = true;
          await persistRoom(roomCode, publicState, secretState);
          await insertSystemMessage(
            roomCode,
            `${senderPlayer.displayName} requested a seat to play.`
          );
        }
      }
    } else if (action === 'room:cancel_seat_request') {
      if (senderPlayer && senderPlayer.seatRequested) {
        senderPlayer.seatRequested = false;
        await persistRoom(roomCode, publicState, secretState);
      }
    } else if (action === 'room:approve_seat' && isHost) {
      const targetId = String(body.targetPlayerId || '');
      const target = publicState.players.find((p) => p.id === targetId);
      if (target) {
        target.seatRequested = false;
        if (publicState.phase === 'LOBBY' || publicState.phase === 'RESULTS') {
          target.isSpectator = false;
          target.queuedAsPlayer = false;
          await persistRoom(roomCode, publicState, secretState);
          await insertSystemMessage(
            roomCode,
            `${target.displayName} was accepted by the Host to play!`
          );
        } else {
          target.queuedAsPlayer = true;
          await persistRoom(roomCode, publicState, secretState);
          await insertSystemMessage(
            roomCode,
            `${target.displayName} was accepted by the Host and joins as a player next round!`
          );
        }
      }
    } else if (action === 'room:decline_seat' && isHost) {
      const targetId = String(body.targetPlayerId || '');
      const target = publicState.players.find((p) => p.id === targetId);
      if (target) {
        target.seatRequested = false;
        target.queuedAsPlayer = false;
        await persistRoom(roomCode, publicState, secretState);
      }
    } else if (action === 'room:transfer_host' && isHost) {
      const targetId = String(body.targetPlayerId || '');
      const target = publicState.players.find((p) => p.id === targetId);
      if (target && target.id !== publicState.hostId) {
        publicState.hostId = target.id;
        for (const p of publicState.players) p.isHost = p.id === target.id;
        await persistRoom(roomCode, publicState, secretState);
        await insertSystemMessage(roomCode, `${target.displayName} is now the Host!`);
      }
    } else if (action === 'room:remove_player' && isHost) {
      const targetId = String(body.targetPlayerId || '');
      if (targetId && targetId !== publicState.hostId) {
        const removed = publicState.players.find((p) => p.id === targetId);
        publicState.players = publicState.players.filter((p) => p.id !== targetId);
        publicState.voiceParticipants = publicState.voiceParticipants.filter(
          (v) => v.playerId !== targetId
        );
        publicState.kickedPlayerIds = Array.from(
          new Set([...(publicState.kickedPlayerIds || []), targetId])
        );
        delete secretState.playerTokens[targetId];
        await persistRoom(roomCode, publicState, secretState);
        if (removed) {
          await insertSystemMessage(roomCode, `${removed.displayName} left the room.`);
        }
      }
    } else if ((action === 'room:start_game' || action === 'room:play_again') && isHost) {
      const minNeeded = publicState.settings.gameMode === 'na_who_sabi' ? 1 : 3;
      const upcomingActiveCount = publicState.players.filter(
        (p) => !p.isSpectator || p.queuedAsPlayer
      ).length;
      if (upcomingActiveCount < minNeeded) {
        return jsonResponse(
          { error: `You need at least ${minNeeded} active player(s) to start.` },
          400
        );
      }
      returnedCard = await startNewRound();
    } else if (
      action === 'room:submit_trivia_answer' &&
      publicState.phase === 'TRIVIA_QUESTION'
    ) {
      if (senderPlayer?.isSpectator) return jsonResponse({ ok: true, room: publicState, serverNow: Date.now() });
      if (!secretState.triviaAnswers[playerId]) {
        const optionIndex = Number(body.optionIndex);
        if (!Number.isNaN(optionIndex)) {
          secretState.triviaAnswers[playerId] = {
            optionIndex,
            answeredAt: Date.now(),
          };
          publicState.activeTrivia = buildActiveTrivia(secretState, 'TRIVIA_QUESTION');
          const connectedActive = activePlayers.filter((p) => p.isConnected !== false);
          if (Object.keys(secretState.triviaAnswers).length >= connectedActive.length) {
            await resolveTriviaRound();
          } else {
            await persistRoom(roomCode, publicState, secretState);
          }
        }
      }
    } else if (
      action === 'room:confirm_card_peek' &&
      publicState.phase === 'CARD_DISTRIBUTION'
    ) {
      if (senderPlayer && !senderPlayer.isSpectator) {
        const nextPeeked = Array.from(
          new Set([...(publicState.cardPeekedPlayerIds || []), playerId])
        );
        publicState.cardPeekedPlayerIds = nextPeeked;
        const connectedActive = activePlayers.filter((p) => p.isConnected !== false);
        const allConnectedPeeked =
          connectedActive.length > 0 &&
          connectedActive.every((p) => nextPeeked.includes(p.id));
        if (allConnectedPeeked) {
          publicState.phase = 'DISCUSSION';
          publicState.pausedRemainingMs = null;
          publicState.phaseEndsAt =
            publicState.settings.roundTimerSeconds > 0
              ? Date.now() + publicState.settings.roundTimerSeconds * 1000
              : null;
        }
        await persistRoom(roomCode, publicState, secretState);
      }
    } else if (
      action === 'room:start_discussion_timer' &&
      isHost &&
      publicState.phase === 'CARD_DISTRIBUTION'
    ) {
      publicState.phase = 'DISCUSSION';
      publicState.pausedRemainingMs = null;
      publicState.phaseEndsAt =
        publicState.settings.roundTimerSeconds > 0
          ? Date.now() + publicState.settings.roundTimerSeconds * 1000
          : null;
      await persistRoom(roomCode, publicState, secretState);
    } else if (
      action === 'room:toggle_pause' &&
      isHost &&
      (publicState.phase === 'CLUE_ROUND' ||
        publicState.phase === 'DISCUSSION' ||
        publicState.phase === 'VOTING')
    ) {
      if (publicState.pausedRemainingMs !== null) {
        publicState.phaseEndsAt = Date.now() + publicState.pausedRemainingMs;
        publicState.pausedRemainingMs = null;
      } else if (publicState.phaseEndsAt !== null) {
        publicState.pausedRemainingMs = Math.max(0, publicState.phaseEndsAt - Date.now());
        publicState.phaseEndsAt = null;
      }
      await persistRoom(roomCode, publicState, secretState);
    } else if (
      action === 'room:end_early_to_voting' &&
      isHost &&
      (publicState.phase === 'CARD_DISTRIBUTION' ||
        publicState.phase === 'CLUE_ROUND' ||
        publicState.phase === 'DISCUSSION')
    ) {
      publicState.phase = 'VOTING';
      secretState.votes = {};
      secretState.revoteCandidates = null;
      secretState.lockedCaughtIds = [];
      secretState.caughtPlayerId = null;
      secretState.caughtPlayerIds = [];
      publicState.votedPlayerIds = [];
      publicState.revoteCandidates = null;
      publicState.caughtPlayerId = null;
      publicState.caughtPlayerIds = [];
      publicState.endedEarlyToVote = true;
      publicState.pausedRemainingMs = null;
      publicState.phaseEndsAt =
        publicState.settings.votingTimerSeconds > 0
          ? Date.now() + publicState.settings.votingTimerSeconds * 1000
          : null;
      await persistRoom(roomCode, publicState, secretState);
    } else if (action === 'room:cast_vote' && publicState.phase === 'VOTING') {
      if (senderPlayer?.isSpectator || secretState.votes[playerId]) {
        return jsonResponse({ ok: true, room: publicState, serverNow: Date.now() });
      }
      const rawTargets = Array.isArray(body.targetIds)
        ? body.targetIds
        : body.targetId
        ? [body.targetId]
        : [];
      const maxPicks = secretState.revoteCandidates
        ? 1
        : getVotePickLimit(activePlayers.length, publicState.settings);

      const validTargets = Array.from(
        new Set(
          rawTargets
            .map((t) => String(t || '').trim())
            .filter((targetId) => {
              if (!targetId || targetId === playerId) return false;
              if (
                secretState.revoteCandidates &&
                !secretState.revoteCandidates.includes(targetId)
              ) {
                return false;
              }
              return activePlayers.some((p) => p.id === targetId);
            })
        )
      ).slice(0, maxPicks);

      const eligibleTargetsCount = activePlayers.filter((p) => {
        if (p.id === playerId) return false;
        if (secretState.revoteCandidates && !secretState.revoteCandidates.includes(p.id)) {
          return false;
        }
        return true;
      }).length;
      const requiredPicks = Math.min(maxPicks, Math.max(1, eligibleTargetsCount));
      if (validTargets.length < requiredPicks) {
        return jsonResponse({ error: `Pick ${requiredPicks} suspect(s).` }, 400);
      }

      secretState.votes[playerId] = validTargets;
      publicState.votedPlayerIds = Object.keys(secretState.votes);

      const eligibleVoters = activePlayers.filter((p) => p.isConnected !== false);
      if (Object.keys(secretState.votes).length >= eligibleVoters.length) {
        await resolveVotingOutcome();
      } else {
        await persistRoom(roomCode, publicState, secretState);
      }
    } else if (
      action === 'room:submit_final_guess' &&
      publicState.phase === 'FINAL_GUESS' &&
      playerId === secretState.caughtPlayerId
    ) {
      await finalizeRound(String(body.guess || '').trim());
    } else if (action === 'room:sync_timer') {
      if (
        publicState.phaseEndsAt &&
        publicState.pausedRemainingMs === null &&
        Date.now() >= publicState.phaseEndsAt
      ) {
        if (publicState.phase === 'CLUE_ROUND' || publicState.phase === 'DISCUSSION') {
          publicState.phase = 'VOTING';
          secretState.votes = {};
          secretState.revoteCandidates = null;
          secretState.lockedCaughtIds = [];
          secretState.caughtPlayerId = null;
          secretState.caughtPlayerIds = [];
          publicState.votedPlayerIds = [];
          publicState.revoteCandidates = null;
          publicState.caughtPlayerId = null;
          publicState.caughtPlayerIds = [];
          publicState.endedEarlyToVote = false;
          publicState.pausedRemainingMs = null;
          publicState.phaseEndsAt =
            publicState.settings.votingTimerSeconds > 0
              ? Date.now() + publicState.settings.votingTimerSeconds * 1000
              : null;
          await persistRoom(roomCode, publicState, secretState);
        } else if (publicState.phase === 'VOTING') {
          await resolveVotingOutcome();
        } else if (publicState.phase === 'FINAL_GUESS') {
          await finalizeRound('');
        } else if (publicState.phase === 'TRIVIA_QUESTION') {
          await resolveTriviaRound();
        }
      }
    } else if (action === 'room:back_to_lobby' && isHost) {
      for (const p of publicState.players) {
        if (p.queuedAsPlayer) {
          p.isSpectator = false;
          p.queuedAsPlayer = false;
          p.seatRequested = false;
        }
      }
      publicState.phase = 'LOBBY';
      publicState.cardPeekedPlayerIds = [];
      publicState.phaseEndsAt = null;
      publicState.pausedRemainingMs = null;
      await persistRoom(roomCode, publicState, secretState);
    } else if (action === 'room:chat') {
      const text = String(body.text || '').trim().slice(0, 240);
      if (text && senderPlayer) {
        await supabase.from('room_messages').insert({
          id: `chat-${Date.now()}-${randomHex(3)}`,
          room_code: roomCode,
          sender_id: senderPlayer.id,
          sender_name: senderPlayer.displayName,
          text,
          is_system: false,
          created_at: Date.now(),
        });
      }
    } else if (action === 'room:voice_join') {
      const listenOnly = Boolean(senderPlayer?.isSpectator) || Boolean(body.listenOnly);
      const muted = listenOnly ? true : Boolean(body.muted);
      const exists = publicState.voiceParticipants.find((v) => v.playerId === playerId);
      if (exists) {
        exists.muted = muted;
        exists.listenOnly = listenOnly;
      } else {
        publicState.voiceParticipants.push({ playerId, muted, listenOnly });
      }
      await persistRoom(roomCode, publicState, secretState);
    } else if (action === 'room:voice_leave') {
      publicState.voiceParticipants = publicState.voiceParticipants.filter(
        (v) => v.playerId !== playerId
      );
      await persistRoom(roomCode, publicState, secretState);
    } else if (action === 'room:voice_mute') {
      const entry = publicState.voiceParticipants.find((v) => v.playerId === playerId);
      if (entry) {
        if (entry.listenOnly || senderPlayer?.isSpectator) {
          entry.muted = true;
          entry.listenOnly = true;
        } else {
          entry.muted = Boolean(body.muted);
        }
        await persistRoom(roomCode, publicState, secretState);
      }
    } else if (action === 'room:leave') {
      if (senderPlayer) {
        senderPlayer.isConnected = false;
        publicState.voiceParticipants = publicState.voiceParticipants.filter(
          (v) => v.playerId !== playerId
        );
        if (playerId === publicState.hostId) {
          const nextHost =
            publicState.players.find(
              (p) => p.id !== playerId && p.isConnected !== false && !p.isSpectator
            ) ||
            publicState.players.find(
              (p) => p.id !== playerId && p.isConnected !== false
            );
          if (nextHost) {
            publicState.hostId = nextHost.id;
            for (const p of publicState.players) p.isHost = p.id === nextHost.id;
            await insertSystemMessage(
              roomCode,
              `Host left the room — ${nextHost.displayName} is now the Host!`
            );
          }
        }
        await persistRoom(roomCode, publicState, secretState);
      }
    }

    return jsonResponse({
      ok: true,
      room: publicState,
      myCard: returnedCard,
      serverNow: Date.now(),
    });
  } catch (err) {
    console.error('game-action error:', err);
    return jsonResponse(
      { error: extractErrorMessage(err, 'Server error') },
      500
    );
  }
});
